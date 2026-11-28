/**
 * Client-provided workflow definition: Butler Mill (21 workflow instructions)
 * Source of truth: Butler Mill workflow sheet.
 */

const nodes = [
  { nodeCode: 'INTAKE', label: 'Intake', machineNumber: null, nodeType: 'INTAKE', clusterGroup: 'INTAKE', stageOrder: 0, laneOrder: 2 },
  { nodeCode: 'NEW_TROLLY_3', label: 'New Trolly-3', machineNumber: '3', nodeType: 'TROLLY', clusterGroup: 'INTAKE', stageOrder: 1, laneOrder: 2 },
  { nodeCode: 'M_1', label: 'Machine 1', machineNumber: '1', nodeType: 'MACHINE', clusterGroup: 'PRIMARY', stageOrder: 2, laneOrder: 1 },
  { nodeCode: 'M_2', label: 'Machine 2', machineNumber: '2', nodeType: 'MACHINE', clusterGroup: 'PRIMARY', stageOrder: 2, laneOrder: 2 },
  { nodeCode: 'M_3', label: 'Machine 3', machineNumber: '3', nodeType: 'MACHINE', clusterGroup: 'PRIMARY', stageOrder: 2, laneOrder: 3 },
  { nodeCode: 'TROLLY', label: 'Trolly', machineNumber: null, nodeType: 'TROLLY', clusterGroup: 'PRIMARY', stageOrder: 3, laneOrder: 2 },
  { nodeCode: 'M_4', label: 'Machine 4', machineNumber: '4', nodeType: 'MACHINE', clusterGroup: 'PRIMARY', stageOrder: 4, laneOrder: 1 },
  { nodeCode: 'M_5', label: 'Machine 5', machineNumber: '5', nodeType: 'MACHINE', clusterGroup: 'PRIMARY', stageOrder: 4, laneOrder: 3 },

  { nodeCode: 'M_6', label: 'Machine 6 (Adkan)', machineNumber: '6', nodeType: 'MACHINE', clusterGroup: 'ADKAN_BANK', stageOrder: 5, laneOrder: 0 },
  { nodeCode: 'M_7', label: 'Machine 7', machineNumber: '7', nodeType: 'MACHINE', clusterGroup: 'MAIN_BANK', stageOrder: 5, laneOrder: 1 },
  { nodeCode: 'M_8', label: 'Machine 8', machineNumber: '8', nodeType: 'MACHINE', clusterGroup: 'MAIN_BANK', stageOrder: 5, laneOrder: 2 },
  { nodeCode: 'M_9', label: 'Machine 9', machineNumber: '9', nodeType: 'MACHINE', clusterGroup: 'MAIN_BANK', stageOrder: 5, laneOrder: 3 },
  { nodeCode: 'M_10', label: 'Machine 10', machineNumber: '10', nodeType: 'MACHINE', clusterGroup: 'MAIN_BANK', stageOrder: 5, laneOrder: 4 },
  { nodeCode: 'M_11', label: 'Machine 11', machineNumber: '11', nodeType: 'MACHINE', clusterGroup: 'MAIN_BANK', stageOrder: 5, laneOrder: 5 },
  { nodeCode: 'M_12', label: 'Machine 12', machineNumber: '12', nodeType: 'MACHINE', clusterGroup: 'MAIN_BANK', stageOrder: 5, laneOrder: 6 },
  { nodeCode: 'M_13', label: 'Machine 13', machineNumber: '13', nodeType: 'MACHINE', clusterGroup: 'MAIN_BANK', stageOrder: 5, laneOrder: 7 },

  { nodeCode: 'M_21', label: 'Machine 21', machineNumber: '21', nodeType: 'MACHINE', clusterGroup: 'SECONDARY', stageOrder: 6, laneOrder: 1 },
  { nodeCode: 'M_20', label: 'Machine 20', machineNumber: '20', nodeType: 'MACHINE', clusterGroup: 'SECONDARY', stageOrder: 6, laneOrder: 2 },
  { nodeCode: 'M_18', label: 'Machine 18', machineNumber: '18', nodeType: 'MACHINE', clusterGroup: 'SECONDARY', stageOrder: 6, laneOrder: 3 },
  { nodeCode: 'M_15', label: 'Machine 15 (Dall)', machineNumber: '15', nodeType: 'MACHINE', clusterGroup: 'DALL_LINE', stageOrder: 6, laneOrder: 5 },

  { nodeCode: 'M_22', label: 'Trolly + 22', machineNumber: '22', nodeType: 'TROLLY', clusterGroup: 'PATTI_A', stageOrder: 7, laneOrder: 2 },
  { nodeCode: 'PATTI', label: 'Patti', machineNumber: null, nodeType: 'PATTI', clusterGroup: 'PATTI_A', stageOrder: 8, laneOrder: 2 },
  { nodeCode: 'TROLLY_PLUS_PATTI', label: 'Trolly + Patti', machineNumber: null, nodeType: 'PATTI', clusterGroup: 'DALL_LINE', stageOrder: 7, laneOrder: 5 },

  { nodeCode: 'M_14', label: 'Machine 14', machineNumber: '14', nodeType: 'MACHINE', clusterGroup: 'SEPARATION', stageOrder: 9, laneOrder: 2 },
  { nodeCode: 'M_16', label: 'Machine 16', machineNumber: '16', nodeType: 'MACHINE', clusterGroup: 'DALL_LINE', stageOrder: 8, laneOrder: 5 },

  { nodeCode: 'M_17', label: 'Machine 17 (Return)', machineNumber: '17', nodeType: 'RETURN_POINT', clusterGroup: 'RETURN_WOOD', stageOrder: 10, laneOrder: 0 },
  { nodeCode: 'M_39', label: 'Machine 39 (Return)', machineNumber: '39', nodeType: 'RETURN_POINT', clusterGroup: 'RETURN_WOOD', stageOrder: 10, laneOrder: 1 },
  { nodeCode: 'M_31', label: 'Machine 31 (Dall / Fatka)', machineNumber: '31', nodeType: 'MACHINE', clusterGroup: 'SORTEX_PREP', stageOrder: 10, laneOrder: 2 },
  { nodeCode: 'M_30', label: 'Machine 30 (Wood)', machineNumber: '30', nodeType: 'STORAGE', clusterGroup: 'RETURN_WOOD', stageOrder: 10, laneOrder: 3 },
  { nodeCode: 'M_28', label: 'Machine 28 (Dall)', machineNumber: '28', nodeType: 'MACHINE', clusterGroup: 'SORTEX_PREP', stageOrder: 10, laneOrder: 4 },
  { nodeCode: 'M_29', label: 'Machine 29 (Fatka)', machineNumber: '29', nodeType: 'MACHINE', clusterGroup: 'FATKA_BANK', stageOrder: 10, laneOrder: 5 },
  { nodeCode: 'M_35', label: 'Machine 35 (Fatka)', machineNumber: '35', nodeType: 'MACHINE', clusterGroup: 'FATKA_BANK', stageOrder: 10, laneOrder: 6 },
  { nodeCode: 'M_26', label: 'Machine 26 (Fatka / Rejection)', machineNumber: '26', nodeType: 'MACHINE', clusterGroup: 'FATKA_BANK', stageOrder: 10, laneOrder: 7 },

  { nodeCode: 'SORTEX_33', label: 'Sortex 33', machineNumber: '33', nodeType: 'SORTEX', clusterGroup: 'SORTEX_POLISH', stageOrder: 11, laneOrder: 1 },
  { nodeCode: 'REJECTION_27', label: 'Rejection-27', machineNumber: '27', nodeType: 'REJECTION_POINT', clusterGroup: 'SORTEX_POLISH', stageOrder: 11, laneOrder: 2 },
  { nodeCode: 'SORTEX_32', label: 'Sortex 32', machineNumber: '32', nodeType: 'SORTEX', clusterGroup: 'SORTEX_POLISH', stageOrder: 11, laneOrder: 4 },
  { nodeCode: 'REJECTION_25', label: 'Rejection-25', machineNumber: '25', nodeType: 'REJECTION_POINT', clusterGroup: 'SORTEX_POLISH', stageOrder: 11, laneOrder: 6 },

  { nodeCode: 'FATKA_POLISHER', label: 'Fatka Polisher', machineNumber: null, nodeType: 'POLISHER', clusterGroup: 'SORTEX_POLISH', stageOrder: 12, laneOrder: 1 },
  { nodeCode: 'SAVNO_POLISHER', label: 'Savno Polisher', machineNumber: null, nodeType: 'POLISHER', clusterGroup: 'SORTEX_POLISH', stageOrder: 12, laneOrder: 4 },

  // Step 21: Standalone reference without transfer arrow
  { nodeCode: 'CHUNNI_TAKI_2', label: 'Chunni Taki-2 (Food Tank-2)', machineNumber: '2', nodeType: 'TANK', clusterGroup: 'TANKS', stageOrder: 12, laneOrder: 7, clientNotes: 'Parenthetical description in source: Food Tank-2. No transfer arrow specified.' },
];

function expandGroup(sources, destinations, opts) {
  const list = [];
  const isGroup = sources.length > 1 || destinations.length > 1;
  for (const source of sources) {
    for (const destination of destinations) {
      list.push({
        source,
        destination,
        isGroupConnection: isGroup,
        groupLabel: isGroup ? `${sources.join(',')} -> ${destinations.join(',')}` : null,
        ...opts,
      });
    }
  }
  return list;
}

const connections = [
  // Step 1: Intake -> New Trolly-3
  ...expandGroup(['INTAKE'], ['NEW_TROLLY_3'], {
    connectionType: 'NORMAL_TRANSFER',
    allowedMaterialClassifications: ['RAW', 'KACHHA'],
    materialLabel: 'Raw Intake',
    clientStepRef: 'BUTLER-Step-1',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 2: New Trolly -> 1, 2, 3
  ...expandGroup(['NEW_TROLLY_3'], ['M_1', 'M_2', 'M_3'], {
    connectionType: 'BRANCHING',
    allowedMaterialClassifications: ['RAW', 'KACHHA'],
    materialLabel: 'Raw to Primary Machines',
    clientStepRef: 'BUTLER-Step-2',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 3: 1, 2, 3 -> Trolly
  ...expandGroup(['M_1', 'M_2', 'M_3'], ['TROLLY'], {
    connectionType: 'MERGING',
    allowedMaterialClassifications: ['RAW', 'KACHHA', 'INTERMEDIATE'],
    materialLabel: 'To Trolly',
    clientStepRef: 'BUTLER-Step-3',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 4: Trolly -> 4, 5
  ...expandGroup(['TROLLY'], ['M_4', 'M_5'], {
    connectionType: 'BRANCHING',
    allowedMaterialClassifications: ['RAW', 'KACHHA', 'INTERMEDIATE'],
    materialLabel: 'To 4, 5',
    clientStepRef: 'BUTLER-Step-4',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 5: 4, 5 -> 6..13
  ...expandGroup(['M_4', 'M_5'], ['M_6', 'M_7', 'M_8', 'M_9', 'M_10', 'M_11', 'M_12', 'M_13'], {
    connectionType: 'BRANCHING',
    allowedMaterialClassifications: ['RAW', 'INTERMEDIATE'],
    materialLabel: 'Main Processing',
    clientStepRef: 'BUTLER-Step-5',
    verificationStatus: 'VERIFIED',
    isActive: true,
    routingCondition: { groupMode: 'OPERATOR_SELECTED' },
  }),
  // Step 6: 4, 5 -> Adkan 6
  ...expandGroup(['M_4', 'M_5'], ['M_6'], {
    connectionType: 'MATERIAL_SEPARATION',
    allowedMaterialClassifications: ['ADKAN'],
    materialLabel: 'Adkan',
    clientStepRef: 'BUTLER-Step-6',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 7: 7..13 -> 21, 20, 18; Dall-15
  ...expandGroup(['M_7', 'M_8', 'M_9', 'M_10', 'M_11', 'M_12', 'M_13'], ['M_21', 'M_20', 'M_18'], {
    connectionType: 'BRANCHING',
    allowedMaterialClassifications: ['INTERMEDIATE'],
    materialLabel: 'To 21, 20, 18',
    clientStepRef: 'BUTLER-Step-7',
    verificationStatus: 'VERIFIED',
    isActive: true,
    routingCondition: { groupMode: 'OPERATOR_SELECTED' },
  }),
  ...expandGroup(['M_7', 'M_8', 'M_9', 'M_10', 'M_11', 'M_12', 'M_13'], ['M_15'], {
    connectionType: 'MATERIAL_SEPARATION',
    allowedMaterialClassifications: ['DALL'],
    materialLabel: 'Dall',
    clientStepRef: 'BUTLER-Step-7',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 8: 21, 20, 18 -> Trolly + 22
  ...expandGroup(['M_21', 'M_20', 'M_18'], ['M_22'], {
    connectionType: 'MERGING',
    allowedMaterialClassifications: ['INTERMEDIATE'],
    materialLabel: 'Trolly + 22',
    clientStepRef: 'BUTLER-Step-8',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 9: 22 -> Patti
  ...expandGroup(['M_22'], ['PATTI'], {
    connectionType: 'NORMAL_TRANSFER',
    allowedMaterialClassifications: ['INTERMEDIATE'],
    materialLabel: '22 → Patti',
    clientStepRef: 'BUTLER-Step-9',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 10: Patti -> 14
  ...expandGroup(['PATTI'], ['M_14'], {
    connectionType: 'NORMAL_TRANSFER',
    allowedMaterialClassifications: ['INTERMEDIATE'],
    materialLabel: 'Patti → 14',
    clientStepRef: 'BUTLER-Step-10',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 11: 14 -> (Return) 17, 39; Dall 31; Wood 30
  ...expandGroup(['M_14'], ['M_17', 'M_39'], {
    connectionType: 'RETURN',
    allowedMaterialClassifications: ['RETURN'],
    materialLabel: 'Return',
    clientStepRef: 'BUTLER-Step-11',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['M_14'], ['M_31'], {
    connectionType: 'MATERIAL_SEPARATION',
    allowedMaterialClassifications: ['DALL', 'FATKA'],
    materialLabel: 'Dall (31)',
    clientStepRef: 'BUTLER-Step-11',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['M_14'], ['M_30'], {
    connectionType: 'MATERIAL_SEPARATION',
    allowedMaterialClassifications: ['WOOD'],
    materialLabel: 'Wood',
    clientStepRef: 'BUTLER-Step-11',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 12: 15 -> Trolly + Patti
  ...expandGroup(['M_15'], ['TROLLY_PLUS_PATTI'], {
    connectionType: 'NORMAL_TRANSFER',
    allowedMaterialClassifications: ['DALL'],
    materialLabel: '15 → Trolly + Patti',
    clientStepRef: 'BUTLER-Step-12',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 13: Trolly + Patti -> 16
  ...expandGroup(['TROLLY_PLUS_PATTI'], ['M_16'], {
    connectionType: 'NORMAL_TRANSFER',
    allowedMaterialClassifications: ['DALL'],
    materialLabel: 'Trolly + Patti → 16',
    clientStepRef: 'BUTLER-Step-13',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 14: 16 -> Dall 28, Wood 30, Fatka-29, 35, 26
  ...expandGroup(['M_16'], ['M_28'], {
    connectionType: 'MATERIAL_SEPARATION',
    allowedMaterialClassifications: ['DALL'],
    materialLabel: 'Dall',
    clientStepRef: 'BUTLER-Step-14',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['M_16'], ['M_30'], {
    connectionType: 'MATERIAL_SEPARATION',
    allowedMaterialClassifications: ['WOOD'],
    materialLabel: 'Wood',
    clientStepRef: 'BUTLER-Step-14',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['M_16'], ['M_29', 'M_35', 'M_26'], {
    connectionType: 'MATERIAL_SEPARATION',
    allowedMaterialClassifications: ['FATKA'],
    materialLabel: 'Fatka',
    clientStepRef: 'BUTLER-Step-14',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 15: 6 Adkan -> 7, 8
  ...expandGroup(['M_6'], ['M_7', 'M_8'], {
    connectionType: 'REPROCESSING',
    allowedMaterialClassifications: ['ADKAN'],
    materialLabel: 'Adkan → 7, 8',
    clientStepRef: 'BUTLER-Step-15',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 16: 7, 8 -> 21
  ...expandGroup(['M_7', 'M_8'], ['M_21'], {
    connectionType: 'MERGING',
    allowedMaterialClassifications: ['ADKAN', 'INTERMEDIATE'],
    materialLabel: '7, 8 → 21',
    clientStepRef: 'BUTLER-Step-16',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 17: 31 Fatka -> Sortex 33, Rejection-27
  ...expandGroup(['M_31'], ['SORTEX_33'], {
    connectionType: 'NORMAL_TRANSFER',
    allowedMaterialClassifications: ['FATKA', 'DALL'],
    materialLabel: 'Fatka → Sortex 33',
    clientStepRef: 'BUTLER-Step-17',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['M_31'], ['REJECTION_27'], {
    connectionType: 'REJECTION',
    allowedMaterialClassifications: ['REJECTION'],
    materialLabel: 'Rejection',
    clientStepRef: 'BUTLER-Step-17',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 18: 28 Dall -> Sortex 32, Rejection-26, 25
  ...expandGroup(['M_28'], ['SORTEX_32'], {
    connectionType: 'NORMAL_TRANSFER',
    allowedMaterialClassifications: ['DALL'],
    materialLabel: 'Dall → Sortex 32',
    clientStepRef: 'BUTLER-Step-18',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['M_28'], ['M_26', 'REJECTION_25'], {
    connectionType: 'REJECTION',
    allowedMaterialClassifications: ['REJECTION'],
    materialLabel: 'Rejection-26, 25',
    clientStepRef: 'BUTLER-Step-18',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 19: 33 -> Fatka Polisher
  ...expandGroup(['SORTEX_33'], ['FATKA_POLISHER'], {
    connectionType: 'FINAL_OUTPUT',
    allowedMaterialClassifications: ['FATKA', 'FINISHED'],
    materialLabel: 'Fatka Polisher',
    clientStepRef: 'BUTLER-Step-19',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 20: 32 -> Savno Polisher
  ...expandGroup(['SORTEX_32'], ['SAVNO_POLISHER'], {
    connectionType: 'FINAL_OUTPUT',
    allowedMaterialClassifications: ['SAVNO', 'DALL', 'FINISHED'],
    materialLabel: 'Savno Polisher',
    clientStepRef: 'BUTLER-Step-20',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
];

const clarifications = [
  {
    clientStepRef: 'BUTLER-Step-1',
    category: 'TERMINOLOGY',
    title: 'Meaning of "New Trolly-3"',
    description: 'Confirm whether "New Trolly-3" is Trolley #3, a 3-trolley unit, or a distinct equipment identifier.',
    affectedNodes: ['NEW_TROLLY_3'],
    status: 'OPEN',
  },
  {
    clientStepRef: 'BUTLER-Step-8, 12, 13',
    category: 'TERMINOLOGY',
    title: 'Meaning of "Trolly + 22" and "Trolly + Patti"',
    description: 'Confirm whether "+" denotes combined equipment or sequential movement (e.g., Trolly then 22).',
    affectedNodes: ['M_22', 'TROLLY_PLUS_PATTI'],
    status: 'OPEN',
  },
  {
    clientStepRef: 'BUTLER-Step-11 & Step-17',
    category: 'MATERIAL_CLASSIFICATION',
    title: 'Machine 31 Material Discrepancy (Dall vs. Fatka)',
    description: 'Step 11 lists Machine 31 as "Dall 31" whereas Step 17 uses "31 Fatka" as source. Do not silently resolve; both Dall and Fatka remain permitted pending confirmation.',
    affectedNodes: ['M_31'],
    status: 'OPEN',
  },
  {
    clientStepRef: 'BUTLER-Step-11',
    category: 'AMBIGUOUS_ROUTE',
    title: 'Return Machines 17 & 39 Outgoing Connections',
    description: 'Step 11 outputs Return to 17 and 39, but no downstream reprocessing/return arrows from 17 and 39 are shown in the workflow.',
    affectedNodes: ['M_17', 'M_39'],
    status: 'OPEN',
  },
  {
    clientStepRef: 'BUTLER-Step-14 & Step-18',
    category: 'DUAL_ROLE_MACHINE',
    title: 'Machine 26 Dual Role (Fatka vs. Rejection)',
    description: 'Machine 26 appears under Fatka (29, 35, 26) in Step 14 and Rejection (26, 25) in Step 18. Confirm its actual role.',
    affectedNodes: ['M_26'],
    status: 'OPEN',
  },
  {
    clientStepRef: 'BUTLER-Step-21',
    category: 'TERMINOLOGY',
    title: 'Chunni Taki-2 (Food Tank-2) Relationship',
    description: 'Step 21 lists "Chunni Taki-2 (Food Tank-2)" without a transfer arrow. Kept as a standalone tank node with no invented transfer connection.',
    affectedNodes: ['CHUNNI_TAKI_2'],
    status: 'OPEN',
  },
];

module.exports = {
  millCode: 'BUTLER_MILL',
  millName: 'Butler Mill',
  millCategory: 'BUTLER_MILL',
  workflowCode: 'BUTLER_WORKFLOW',
  workflowName: 'Butler Mill Production Workflow (21 Steps)',
  nodes,
  connections,
  clarifications,
};
