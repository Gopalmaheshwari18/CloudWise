/**
 * Predefined 24-hour Request-Per-Second (RPS) workload templates.
 * All templates are SIMULATED EXAMPLES intended to help users explore
 * realistic traffic shapes and must always be labeled as simulated.
 */

export const WORKLOAD_TEMPLATES = Object.freeze([
  Object.freeze({
    id: 'college-erp',
    name: 'College ERP',
    isSimulated: true,
    badge: 'Simulated Example',
    description:
      'Daytime campus administrative & student portal traffic peaking during morning check-in and afternoon hours (09:00–16:00).',
    hourlyRps: Object.freeze([
      10, 8, 6, 5, 8, 18, 45, 95, 160, 220, 240, 210,
      195, 230, 250, 225, 180, 120, 75, 50, 35, 25, 18, 12,
    ]),
  }),
  Object.freeze({
    id: 'food-delivery',
    name: 'Food Delivery',
    isSimulated: true,
    badge: 'Simulated Example',
    description:
      'Bimodal meal-time traffic with sharp lunch (12:00–14:00) and dinner (19:00–22:00) surges.',
    hourlyRps: Object.freeze([
      25, 15, 10, 8, 10, 18, 35, 65, 90, 85, 110, 180,
      280, 290, 210, 115, 95, 125, 210, 340, 360, 310, 175, 70,
    ]),
  }),
  Object.freeze({
    id: 'ecommerce',
    name: 'E-commerce',
    isSimulated: true,
    badge: 'Simulated Example',
    description:
      'Gradual daytime browsing that builds toward a sustained evening shopping peak (18:00–22:00).',
    hourlyRps: Object.freeze([
      30, 20, 15, 12, 14, 22, 40, 70, 105, 135, 160, 175,
      185, 180, 190, 200, 215, 245, 295, 330, 345, 300, 190, 85,
    ]),
  }),
  Object.freeze({
    id: 'online-learning',
    name: 'Online Learning',
    isSimulated: true,
    badge: 'Simulated Example',
    description:
      'Morning virtual classroom load (09:00–12:00) followed by an evening study and assignment peak (18:00–21:00).',
    hourlyRps: Object.freeze([
      15, 10, 8, 6, 8, 15, 35, 80, 145, 210, 235, 220,
      165, 150, 170, 185, 195, 225, 275, 305, 280, 205, 105, 45,
    ]),
  }),
]);

export function getWorkloadTemplateById(templateId) {
  return WORKLOAD_TEMPLATES.find((template) => template.id === templateId) || null;
}
