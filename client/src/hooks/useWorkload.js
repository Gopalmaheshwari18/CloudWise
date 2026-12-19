import { useContext } from 'react';
import { WorkloadContext } from '../context/workloadContextInstance.js';

export function useWorkload() {
  const context = useContext(WorkloadContext);
  if (!context) {
    throw new Error('useWorkload must be used within a WorkloadProvider');
  }
  return context;
}
