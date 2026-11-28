export type Role = 'ADMIN' | 'SUPERVISOR' | 'OPERATOR';

export type MillCategory = 'APPL' | 'BUTLER_MILL' | 'DESI_MILL' | 'LEGACY';

export interface Unit {
  _id: string;
  name: string;
  code: string;
  millCategory?: MillCategory;
  activeWorkflowVersion?: {
    _id: string;
    versionNumber: number;
    status: string;
  } | string | null;
}

export type Mill = Unit;

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  unit: string | Unit | null;
  allowedMills?: Array<string | Unit>;
  permissions?: string[];
}

export type SiloStatus = 'EMPTY' | 'FILLING' | 'FULL_SITTING' | 'EMPTYING';

export interface Silo {
  _id: string;
  unit: string | Unit;
  name: string;
  status: SiloStatus;
  capacityKg: number | null;
  currentQuantityKg: number;
  materialType: string | null;
}

export interface WorkflowNodeItem {
  _id: string;
  nodeCode: string;
  label: string;
  machineNumber: string | null;
  nodeType: string;
  clusterGroup: string;
  stageOrder: number;
  laneOrder: number;
  manualStatus: string;
  currentStockKg?: number;
  activeLotsCount?: number;
  idleTimeFormatted?: string;
  isActive: boolean;
}

export interface WorkflowConnectionItem {
  _id: string;
  sourceNode: string | WorkflowNodeItem;
  destinationNode: string | WorkflowNodeItem;
  connectionType: string;
  allowedMaterialClassifications: string[];
  materialLabel: string | null;
  clientStepRef: string;
  isActive: boolean;
  verificationStatus: 'VERIFIED' | 'PENDING_CLARIFICATION' | 'STRUCK_OUT_EXCLUDED' | 'DRAFT';
  clarificationNote?: string | null;
}

export interface ProductionBatchItem {
  _id: string;
  batchNumber: string;
  mill: Unit | string;
  rawMaterial: {
    _id: string;
    code: string;
    name: string;
    classification?: string;
  };
  initialQtyKg: number;
  additionalInputQtyKg: number;
  currentWipQtyKg: number;
  finishedOutputQtyKg: number;
  rejectedQtyKg: number;
  processLossQtyKg: number;
  returnedQtyKg: number;
  status: 'ACTIVE' | 'COMPLETED' | 'HOLD' | 'REVERSED';
  created_at: string;
}
