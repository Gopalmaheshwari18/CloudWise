/**
 * Rule-based Cloud Service Model and Deployment Model Recommendation Engine.
 *
 * SERVICE MODEL PRIORITY RULES:
 * 1. If requiresOsControl is true -> IaaS
 *    (OS-level control takes precedence even if ready-made software was chosen,
 *     because neither PaaS nor SaaS grants OS/kernel access.)
 * 2. Else if appType is 'custom' and requiresOsControl is false -> PaaS
 * 3. Else (appType is 'ready_made' and requiresOsControl is false) -> SaaS
 *
 * DEPLOYMENT MODEL PRIORITY RULES (evaluated strictly top-to-bottom):
 * 1. sharedAcrossInstitutions === true -> Community Cloud
 * 2. dataMustStayOnCampus === true && nonSensitivePublicCloud === false -> Private Cloud
 * 3. dataMustStayOnCampus === true && nonSensitivePublicCloud === true -> Hybrid Cloud
 * 4. dataMustStayOnCampus === false && nonSensitivePublicCloud === true -> Public Cloud
 * 5. dataMustStayOnCampus === false && nonSensitivePublicCloud === false -> Private Cloud
 */

const SERVICE_MODEL_DETAILS = Object.freeze({
  IaaS: {
    advantages: [
      'Full root/administrator control over the operating system, runtime, and network stack.',
      'Supports custom kernel tuning, legacy dependencies, and specialized system packages.',
      'Flexible VM sizing across Small, Medium, and Large options with on-demand or reserved billing.',
    ],
    limitations: [
      'Team is responsible for OS patching, security hardening, scaling policies, and runtime maintenance.',
      'Higher operational overhead than PaaS or SaaS for small startup engineering teams.',
    ],
  },
  PaaS: {
    advantages: [
      'Managed runtime, OS patching, and deployment pipeline let developers focus on application code.',
      'Built-in horizontal scaling makes handling variable traffic easier without managing VMs directly.',
      'Faster time-to-market for custom web and API applications.',
    ],
    limitations: [
      'No direct OS-level or kernel-level access for low-level system customization.',
      'Runtime and platform constraints are governed by the managed provider environment.',
    ],
  },
  SaaS: {
    advantages: [
      'Zero infrastructure or application code maintenance—ready to use immediately.',
      'Predictable per-user monthly pricing without capacity planning or VM management.',
      'Updates, backups, and availability are handled entirely by the software vendor.',
    ],
    limitations: [
      'Minimal customization compared with building a custom application on PaaS or IaaS.',
      'No control over underlying servers, OS configuration, or scaling internals.',
    ],
  },
});

const DEPLOYMENT_MODEL_DETAILS = Object.freeze({
  'Community Cloud': {
    advantages: [
      'Enables shared infrastructure, governance, and cost splitting across partner institutions.',
      'Tailored compliance and security policies common to participating organizations.',
      'Avoids duplicating standalone private infrastructure at every institution.',
    ],
    limitations: [
      'Requires inter-institutional coordination on governance, access control, and cost allocation.',
      'Less autonomous than a single-tenant Private Cloud and less elastic than pure Public Cloud.',
    ],
  },
  'Private Cloud': {
    advantages: [
      'Dedicated single-tenant infrastructure keeps all data and workloads strictly isolated.',
      'Satisfies strict campus data residency or policies prohibiting public cloud usage.',
      'Predictable physical/network boundary for sensitive institutional records.',
    ],
    limitations: [
      'Higher upfront or dedicated capacity cost with limited burst elasticity.',
      'Internal team or vendor must manage capacity planning for traffic spikes.',
    ],
  },
  'Hybrid Cloud': {
    advantages: [
      'Keeps sensitive institutional data safely on private/campus infrastructure.',
      'Allows non-sensitive, public-facing, or burst workloads to leverage elastic public cloud capacity.',
      'Balances compliance boundaries with cost-effective scalability.',
    ],
    limitations: [
      'Requires secure network connectivity (VPN/API gateway) and clear data classification between tiers.',
      'More architectural complexity than a single-environment deployment.',
    ],
  },
  'Public Cloud': {
    advantages: [
      'Maximum elasticity and pay-as-you-go scalability with zero hardware procurement.',
      'Fastest provisioning and lowest operational barrier for startups without campus restrictions.',
      'Supports on-demand and reserved capacity models seamlessly.',
    ],
    limitations: [
      'Shared multi-tenant provider environment may not satisfy strict on-campus residency mandates.',
      'Unmonitored traffic spikes or egress transfer can increase monthly bills.',
    ],
  },
});

export function recommendServiceModel(workload) {
  const { requiresOsControl, appType, appName } = workload;

  let model;
  let ruleApplied;
  let explanation;

  if (requiresOsControl) {
    model = 'IaaS';
    ruleApplied = 'Rule 1: OS-level control required';
    explanation =
      appType === 'ready_made'
        ? `${appName} requires OS-level control. Even though ready-made software was indicated, IaaS is recommended because full operating system and VM access is mandatory.`
        : `${appName} requires OS-level control, so IaaS is recommended to give your team direct access to virtual machines, OS configuration, and system-level packages.`;
  } else if (appType === 'custom') {
    model = 'PaaS';
    ruleApplied = 'Rule 2: Custom application without OS-level control';
    explanation = `${appName} is a custom application that does not require OS-level control. PaaS provides a managed runtime so your team can deploy custom code without maintaining operating systems or VMs.`;
  } else {
    model = 'SaaS';
    ruleApplied = 'Rule 3: Ready-made software without OS-level control';
    explanation = `${appName} uses ready-made software and does not require OS-level control. SaaS delivers immediate functionality on a per-user basis without building or managing infrastructure.`;
  }

  const rejectedReasons = {
    IaaS:
      'Not selected because OS-level control is not required; managing virtual machines and OS patching adds unnecessary operational overhead.',
    PaaS: requiresOsControl
      ? 'Not selected because PaaS abstracts away the operating system and cannot satisfy your OS-level control requirement.'
      : 'Not selected because you chose ready-made software rather than building and maintaining a custom application.',
    SaaS: requiresOsControl
      ? 'Not selected because SaaS does not grant OS-level or infrastructure control.'
      : 'Not selected because you are developing a custom application, whereas SaaS is designed for off-the-shelf software.',
  };

  const rejectedAlternatives = ['IaaS', 'PaaS', 'SaaS']
    .filter((candidate) => candidate !== model)
    .map((candidate) => ({
      model: candidate,
      reason: rejectedReasons[candidate],
    }));

  return {
    model,
    ruleApplied,
    explanation,
    advantages: SERVICE_MODEL_DETAILS[model].advantages,
    limitations: SERVICE_MODEL_DETAILS[model].limitations,
    rejectedAlternatives,
  };
}

export function recommendDeploymentModel(workload) {
  const {
    sharedAcrossInstitutions,
    dataMustStayOnCampus,
    nonSensitivePublicCloud,
    appName,
  } = workload;

  let model;
  let priorityRule;
  let explanation;

  if (sharedAcrossInstitutions) {
    model = 'Community Cloud';
    priorityRule = 'Priority 1: Shared across multiple institutions';
    explanation = `${appName} must be shared across multiple institutions. Under Priority Rule 1, Community Cloud takes precedence to support shared governance and pooled infrastructure across partner organizations.`;
  } else if (dataMustStayOnCampus && !nonSensitivePublicCloud) {
    model = 'Private Cloud';
    priorityRule = 'Priority 2: Campus data residency with no public cloud usage';
    explanation = `${appName} must keep data on campus and cannot run non-sensitive workloads on public cloud. Private Cloud is selected to isolate all data and compute within dedicated private infrastructure.`;
  } else if (dataMustStayOnCampus && nonSensitivePublicCloud) {
    model = 'Hybrid Cloud';
    priorityRule = 'Priority 3: Campus data residency with public cloud for non-sensitive workloads';
    explanation = `${appName} requires sensitive data to remain on campus while permitting non-sensitive workloads on public cloud. Hybrid Cloud keeps sensitive records private and bursts non-sensitive services to public cloud.`;
  } else if (!dataMustStayOnCampus && nonSensitivePublicCloud) {
    model = 'Public Cloud';
    priorityRule = 'Priority 4: No campus restriction and public cloud permitted';
    explanation = `${appName} has no campus data residency restriction, is not shared across institutions, and allows public cloud execution. Public Cloud provides the simplest elastic hosting option.`;
  } else {
    model = 'Private Cloud';
    priorityRule = 'Priority 5: No campus restriction, but public cloud usage is not permitted';
    explanation = `Although ${appName} does not require campus residency, public cloud usage is not permitted for non-sensitive workloads. Private Cloud is selected to provide dedicated non-public hosting.`;
  }

  const rejectedReasons = {
    'Community Cloud':
      'Not selected because the workload is not shared across multiple institutions.',
    'Private Cloud': sharedAcrossInstitutions
      ? 'Not selected because Priority Rule 1 (multi-institution sharing) favors Community Cloud over a single-institution Private Cloud.'
      : dataMustStayOnCampus && nonSensitivePublicCloud
        ? 'Not selected because non-sensitive workloads are permitted on public cloud, making Hybrid Cloud more flexible than running everything privately.'
        : 'Not selected because there is neither a campus residency mandate nor a restriction prohibiting public cloud.',
    'Hybrid Cloud': sharedAcrossInstitutions
      ? 'Not selected because Priority Rule 1 selects Community Cloud when multiple institutions share infrastructure.'
      : !dataMustStayOnCampus
        ? 'Not selected because data does not need to stay on campus, so splitting workloads across private and public environments is unnecessary.'
        : 'Not selected because non-sensitive workloads cannot run on public cloud, ruling out any public cloud component.',
    'Public Cloud': sharedAcrossInstitutions
      ? 'Not selected because multi-institution shared governance takes Priority Rule 1 (Community Cloud).'
      : dataMustStayOnCampus
        ? 'Not selected because sensitive data must remain on campus, preventing a pure Public Cloud deployment.'
        : 'Not selected because public cloud usage is not permitted for this workload.',
  };

  const allDeploymentModels = [
    'Community Cloud',
    'Private Cloud',
    'Hybrid Cloud',
    'Public Cloud',
  ];

  const rejectedAlternatives = allDeploymentModels
    .filter((candidate) => candidate !== model)
    .map((candidate) => ({
      model: candidate,
      reason: rejectedReasons[candidate],
    }));

  return {
    model,
    priorityRule,
    explanation,
    advantages: DEPLOYMENT_MODEL_DETAILS[model].advantages,
    limitations: DEPLOYMENT_MODEL_DETAILS[model].limitations,
    rejectedAlternatives,
  };
}

export function generateRecommendations(workload) {
  return {
    serviceModel: recommendServiceModel(workload),
    deploymentModel: recommendDeploymentModel(workload),
  };
}
