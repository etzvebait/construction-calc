import { CalculatorType } from './calculators';

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string;
  projectType: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavedResult {
  id: string;
  projectId: string;
  calculatorType: CalculatorType;
  label: string;
  inputsJson: string;
  outputsJson: string;
  unitSystem: string;
  notes: string;
  createdAt: string;
}
