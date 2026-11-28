/**
 * Client-provided workflow definition: APPL (15 workflow instructions)
 * Source of truth: APPL handwritten/transcribed workflow sheet.
 * Uncertain (?) and struck-out routes are marked PENDING_CLARIFICATION / STRUCK_OUT_EXCLUDED
 * and remain inactive in production until confirmed by Porwal Agro.
 */

const nodes = [
  { nodeCode: 'INTAKE', label: 'Intake', machineNumber: null, nodeType: 'INTAKE', clusterGroup: 'INTAKE', stageOrder: 0, laneOrder: 1 },
  { nodeCode: 'M_1', label: 'Machine 1', machineNumber: '1', nodeType: 'MACHINE', clusterGroup: 'PRIMARY', stageOrder: 1, laneOrder: 0 },
  { nodeCode: 'M_2', label: 'Machine 2', machineNumber: '2', nodeType: 'MACHINE', clusterGroup: 'PRIMARY', stageOrder: 1, laneOrder: 1 },
  { nodeCode: 'M_3', label: 'Machine 3', machineNumber: '3', nodeType: 'MACHINE', clusterGroup: 'PRIMARY', stageOrder: 1, laneOrder: 2 },
  { nodeCode: 'KACHHA_TROLLY', label: 'Kachha (raw) Trolly', machineNumber: null, nodeType: 'TROLLY', clusterGroup: 'PRIMARY', stageOrder: 2, laneOrder: 1 },
  { nodeCode: 'M_7', label: 'Machine 7', machineNumber: '7', nodeType: 'MACHINE', clusterGroup: 'MILLING', stageOrder: 3, laneOrder: 1 },

  { nodeCode: 'M_8', label: 'Machine 8', machineNumber: '8', nodeType: 'MACHINE', clusterGroup: 'MILLING', stageOrder: 4, laneOrder: 0 },
  { nodeCode: 'M_9', label: 'Machine 9', machineNumber: '9', nodeType: 'MACHINE', clusterGroup: 'MILLING', stageOrder: 4, laneOrder: 1 },
  { nodeCode: 'M_15', label: 'Machine 15', machineNumber: '15', nodeType: 'MACHINE', clusterGroup: 'MILLING', stageOrder: 4, laneOrder: 2 },
  { nodeCode: 'M_16', label: 'Machine 16', machineNumber: '16', nodeType: 'MACHINE', clusterGroup: 'MILLING', stageOrder: 4, laneOrder: 3 },
  { nodeCode: 'M_17', label: 'Machine 17 (Dall)', machineNumber: '17', nodeType: 'MACHINE', clusterGroup: 'DALL_BRANCH', stageOrder: 4, laneOrder: 4 },
  { nodeCode: 'M_18', label: 'Machine 18 (Dall)', machineNumber: '18', nodeType: 'MACHINE', clusterGroup: 'DALL_BRANCH', stageOrder: 4, laneOrder: 5 },

  { nodeCode: 'TROLLY_BC', label: 'Trolly B.C.', machineNumber: null, nodeType: 'TROLLY', clusterGroup: 'PATTI_STAGE', stageOrder: 5, laneOrder: 2 },
  { nodeCode: 'PATTI', label: 'Patti', machineNumber: null, nodeType: 'PATTI', clusterGroup: 'PATTI_STAGE', stageOrder: 6, laneOrder: 2 },

  { nodeCode: 'M_23', label: 'Machine 23', machineNumber: '23', nodeType: 'MACHINE', clusterGroup: 'PATTI_STAGE', stageOrder: 7, laneOrder: 1 },
  { nodeCode: 'M_24', label: 'Machine 24', machineNumber: '24', nodeType: 'MACHINE', clusterGroup: 'DALL_BRANCH', stageOrder: 7, laneOrder: 4 },

  { nodeCode: 'M_27', label: 'Machine 27 (Dall)', machineNumber: '27', nodeType: 'MACHINE', clusterGroup: 'SORTEX_PREP', stageOrder: 8, laneOrder: 0 },
  { nodeCode: 'M_25', label: 'Machine 25 (Ghund)', machineNumber: '25', nodeType: 'MACHINE', clusterGroup: 'GHUND', stageOrder: 8, laneOrder: 1 },
  { nodeCode: 'M_26', label: 'Machine 26 (Ghund)', machineNumber: '26', nodeType: 'MACHINE', clusterGroup: 'GHUND', stageOrder: 8, laneOrder: 2 },
  { nodeCode: 'M_21', label: 'Machine 21', machineNumber: '21', nodeType: 'MACHINE', clusterGroup: 'DALL_BRANCH', stageOrder: 8, laneOrder: 3 },
  { nodeCode: 'M_22', label: 'Machine 22', machineNumber: '22', nodeType: 'MACHINE', clusterGroup: 'DALL_BRANCH', stageOrder: 8, laneOrder: 4 },
  { nodeCode: 'M_19', label: 'Machine 19 (Wood)', machineNumber: '19', nodeType: 'MACHINE', clusterGroup: 'WOOD_PENDING', stageOrder: 8, laneOrder: 5 },

  { nodeCode: 'SORTEX_DALL_12', label: 'Sortex Dall-12', machineNumber: '12', nodeType: 'SORTEX', clusterGroup: 'SORTEX', stageOrder: 9, laneOrder: 0 },
  { nodeCode: 'SORTEX_DALL_13', label: 'Sortex Dall-13', machineNumber: '13', nodeType: 'SORTEX', clusterGroup: 'SORTEX', stageOrder: 9, laneOrder: 1 },
  { nodeCode: 'REJECTION_28', label: 'Rejection-28', machineNumber: '28', nodeType: 'REJECTION_POINT', clusterGroup: 'SORTEX', stageOrder: 9, laneOrder: 2 },
  { nodeCode: 'SORTEX_11', label: 'Sortex 11', machineNumber: '11', nodeType: 'SORTEX', clusterGroup: 'SORTEX', stageOrder: 9, laneOrder: 3 },
  { nodeCode: 'REJECTION_29', label: 'Rejection-29', machineNumber: '29', nodeType: 'REJECTION_POINT', clusterGroup: 'SORTEX', stageOrder: 9, laneOrder: 4 },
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
  // Step 1: Intake -> 1, 2, 3
  ...expandGroup(['INTAKE'], ['M_1', 'M_2', 'M_3'], {
    connectionType: 'BRANCHING',
    allowedMaterialClassifications: ['RAW', 'KACHHA'],
    materialLabel: 'Raw Intake',
    clientStepRef: 'APPL-Step-1',
    verificationStatus: 'VERIFIED',
    isActive: true,
    routingCondition: { groupMode: 'OPERATOR_SELECTED' },
  }),
  // Step 2: 1, 2, 3 -> Kachha (raw) Trolly
  ...expandGroup(['M_1', 'M_2', 'M_3'], ['KACHHA_TROLLY'], {
    connectionType: 'MERGING',
    allowedMaterialClassifications: ['RAW', 'KACHHA'],
    materialLabel: 'Kachha (raw)',
    clientStepRef: 'APPL-Step-2',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 3: Kachha Trolly -> 7
  ...expandGroup(['KACHHA_TROLLY'], ['M_7'], {
    connectionType: 'NORMAL_TRANSFER',
    allowedMaterialClassifications: ['RAW', 'KACHHA'],
    materialLabel: 'Kachha',
    clientStepRef: 'APPL-Step-3',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 4: 7 -> 8, 9, 15, 16; Dall -> 17, 18
  ...expandGroup(['M_7'], ['M_8', 'M_9', 'M_15', 'M_16'], {
    connectionType: 'BRANCHING',
    allowedMaterialClassifications: ['RAW', 'KACHHA', 'INTERMEDIATE'],
    materialLabel: 'Main Stream',
    clientStepRef: 'APPL-Step-4',
    verificationStatus: 'VERIFIED',
    isActive: true,
    routingCondition: { groupMode: 'OPERATOR_SELECTED' },
  }),
  ...expandGroup(['M_7'], ['M_17', 'M_18'], {
    connectionType: 'MATERIAL_SEPARATION',
    allowedMaterialClassifications: ['DALL'],
    materialLabel: 'Dall',
    clientStepRef: 'APPL-Step-4',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 5: 8, 9, 15, 16 -> Trolly B.C.
  ...expandGroup(['M_8', 'M_9', 'M_15', 'M_16'], ['TROLLY_BC'], {
    connectionType: 'MERGING',
    allowedMaterialClassifications: ['RAW', 'KACHHA', 'INTERMEDIATE'],
    materialLabel: 'Intermediate → Trolly B.C.',
    clientStepRef: 'APPL-Step-5',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 6: B.C. -> Patti
  ...expandGroup(['TROLLY_BC'], ['PATTI'], {
    connectionType: 'NORMAL_TRANSFER',
    allowedMaterialClassifications: ['RAW', 'KACHHA', 'INTERMEDIATE'],
    materialLabel: 'B.C. → Patti (Path A)',
    clientStepRef: 'APPL-Step-6',
    verificationStatus: 'VERIFIED',
    isActive: true,
    routingCondition: { path: 'BC_STREAM_PATH_A', targetNode: 'M_23' },
  }),
  // Step 7: Patti -> 23 (struck-out number excluded)
  ...expandGroup(['PATTI'], ['M_23'], {
    connectionType: 'NORMAL_TRANSFER',
    allowedMaterialClassifications: ['RAW', 'KACHHA', 'INTERMEDIATE'],
    materialLabel: 'Patti → 23',
    clientStepRef: 'APPL-Step-7',
    verificationStatus: 'VERIFIED',
    isActive: true,
    routingCondition: { path: 'BC_STREAM_PATH_A' },
  }),
  // Step 8: 23 -> Dall 27; (Ghund) 25, 26
  ...expandGroup(['M_23'], ['M_27'], {
    connectionType: 'MATERIAL_SEPARATION',
    allowedMaterialClassifications: ['DALL'],
    materialLabel: 'Dall',
    clientStepRef: 'APPL-Step-8',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['M_23'], ['M_25', 'M_26'], {
    connectionType: 'MATERIAL_SEPARATION',
    allowedMaterialClassifications: ['GHUND'],
    materialLabel: 'Ghund',
    clientStepRef: 'APPL-Step-8',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 9: 17, 18 Dall -> Trolly B.C.
  ...expandGroup(['M_17', 'M_18'], ['TROLLY_BC'], {
    connectionType: 'MERGING',
    allowedMaterialClassifications: ['DALL'],
    materialLabel: 'Dall → Trolly B.C.',
    clientStepRef: 'APPL-Step-9',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 10: Trolly B.C. -> Patti
  ...expandGroup(['TROLLY_BC'], ['PATTI'], {
    connectionType: 'NORMAL_TRANSFER',
    allowedMaterialClassifications: ['DALL'],
    materialLabel: 'Trolly B.C. → Patti (Dall Path B)',
    clientStepRef: 'APPL-Step-10',
    verificationStatus: 'VERIFIED',
    isActive: true,
    routingCondition: { path: 'DALL_STREAM_PATH_B', targetNode: 'M_24' },
  }),
  // Step 11: Patti -> 24
  ...expandGroup(['PATTI'], ['M_24'], {
    connectionType: 'NORMAL_TRANSFER',
    allowedMaterialClassifications: ['DALL'],
    materialLabel: 'Patti → 24',
    clientStepRef: 'APPL-Step-11',
    verificationStatus: 'VERIFIED',
    isActive: true,
    routingCondition: { path: 'DALL_STREAM_PATH_B' },
  }),
  // Step 12: 24 -> 21, 22
  ...expandGroup(['M_24'], ['M_21', 'M_22'], {
    connectionType: 'BRANCHING',
    allowedMaterialClassifications: ['DALL', 'INTERMEDIATE'],
    materialLabel: 'Dall Stream',
    clientStepRef: 'APPL-Step-12',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 13: Dall -> Wood -> 19, (?) 26, (?) 21, 22 (UNVERIFIED - INACTIVE)
  ...expandGroup(['M_24'], ['M_19'], {
    connectionType: 'MATERIAL_SEPARATION',
    allowedMaterialClassifications: ['WOOD'],
    materialLabel: 'Dall → Wood → 19 (Unverified)',
    clientStepRef: 'APPL-Step-13',
    verificationStatus: 'PENDING_CLARIFICATION',
    isActive: false,
    clarificationNote: 'Client must confirm source of Wood stream to Machine 19.',
  }),
  ...expandGroup(['M_19'], ['M_26', 'M_21', 'M_22'], {
    connectionType: 'BRANCHING',
    allowedMaterialClassifications: ['WOOD', 'INTERMEDIATE'],
    materialLabel: '(?) Unconfirmed Wood Route',
    clientStepRef: 'APPL-Step-13',
    verificationStatus: 'PENDING_CLARIFICATION',
    isActive: false,
    clarificationNote: 'Step 13 contains (?) beside 26 and 21, 22. Do not activate until confirmed.',
  }),
  // Step 14: 27 -> Sortex Dall-12, 13, Rejection-28
  ...expandGroup(['M_27'], ['SORTEX_DALL_12', 'SORTEX_DALL_13'], {
    connectionType: 'BRANCHING',
    allowedMaterialClassifications: ['DALL', 'FINISHED'],
    materialLabel: 'Sortex Dall',
    clientStepRef: 'APPL-Step-14',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['M_27'], ['REJECTION_28'], {
    connectionType: 'REJECTION',
    allowedMaterialClassifications: ['REJECTION'],
    materialLabel: 'Rejection',
    clientStepRef: 'APPL-Step-14',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 15: 21, 22 -> Sortex 11, Rejection-29
  ...expandGroup(['M_21', 'M_22'], ['SORTEX_11'], {
    connectionType: 'MERGING',
    allowedMaterialClassifications: ['DALL', 'FINISHED'],
    materialLabel: 'Sortex 11',
    clientStepRef: 'APPL-Step-15',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['M_21', 'M_22'], ['REJECTION_29'], {
    connectionType: 'REJECTION',
    allowedMaterialClassifications: ['REJECTION'],
    materialLabel: 'Rejection',
    clientStepRef: 'APPL-Step-15',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
];

const clarifications = [
  {
    clientStepRef: 'APPL-Step-6 & Step-10',
    category: 'OPERATIONAL_RULE',
    title: 'Dual Trolly B.C. → Patti Routing Condition',
    description: 'Steps 6→7 (to Machine 23) and Steps 10→11 (Dall from 17,18 to Machine 24) both traverse Trolly B.C. → Patti. Confirm whether Patti is one physical stage conditioned by material/batch or two physical Patti lines.',
    affectedNodes: ['TROLLY_BC', 'PATTI', 'M_23', 'M_24'],
    status: 'OPEN',
  },
  {
    clientStepRef: 'APPL-Step-7',
    category: 'STRUCK_OUT',
    title: 'Struck-out Machine Number After Patti',
    description: 'Step 7 lists Patti → 23 and a struck-out number. The struck-out destination has been excluded and not created.',
    affectedNodes: ['PATTI', 'M_23'],
    status: 'EXCLUDED',
  },
  {
    clientStepRef: 'APPL-Step-13',
    category: 'AMBIGUOUS_ROUTE',
    title: 'Uncertain Wood Destinations (19, (?) 26, (?) 21, 22)',
    description: 'Step 13 shows "Dall → Wood → 19, (?) 26, (?) 21, 22". Routes remain inactive in PENDING_CLARIFICATION until source node and (?) destinations are verified.',
    affectedNodes: ['M_19', 'M_26', 'M_21', 'M_22'],
    status: 'OPEN',
  },
];

module.exports = {
  millCode: 'APPL',
  millName: 'APPL Mill',
  millCategory: 'APPL',
  workflowCode: 'APPL_WORKFLOW',
  workflowName: 'APPL Production Workflow (15 Steps)',
  nodes,
  connections,
  clarifications,
};
