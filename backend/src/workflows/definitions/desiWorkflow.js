/**
 * Client-provided workflow definition: Desi Mill (24 workflow instructions)
 * Source of truth: Desi Mill workflow sheet.
 * Struck-out routes (Step 16) and ambiguous Step 18 Wood/MTR routes are stored inactive
 * until explicitly verified by Porwal Agro.
 */

const nodes = [
  // Cluster 1: INTAKE_PRIMARY
  { nodeCode: 'INTAKE', label: 'Intake', machineNumber: null, nodeType: 'INTAKE', clusterGroup: 'INTAKE_PRIMARY', stageOrder: 0, laneOrder: 2 },
  { nodeCode: 'M_1', label: 'Machine 1', machineNumber: '1', nodeType: 'MACHINE', clusterGroup: 'INTAKE_PRIMARY', stageOrder: 1, laneOrder: 1 },
  { nodeCode: 'M_2', label: 'Machine 2', machineNumber: '2', nodeType: 'MACHINE', clusterGroup: 'INTAKE_PRIMARY', stageOrder: 1, laneOrder: 2 },
  { nodeCode: 'M_3', label: 'Machine 3', machineNumber: '3', nodeType: 'MACHINE', clusterGroup: 'INTAKE_PRIMARY', stageOrder: 1, laneOrder: 3 },
  { nodeCode: 'TROLLY_4', label: '4 + Trolly', machineNumber: '4', nodeType: 'TROLLY', clusterGroup: 'INTAKE_PRIMARY', stageOrder: 2, laneOrder: 2 },

  { nodeCode: 'M_5', label: 'Machine 5 (Dall)', machineNumber: '5', nodeType: 'MACHINE', clusterGroup: 'INTAKE_PRIMARY', stageOrder: 3, laneOrder: 0 },
  { nodeCode: 'M_6', label: 'Machine 6', machineNumber: '6', nodeType: 'MACHINE', clusterGroup: 'INTAKE_PRIMARY', stageOrder: 3, laneOrder: 1 },
  { nodeCode: 'M_7', label: 'Machine 7', machineNumber: '7', nodeType: 'MACHINE', clusterGroup: 'INTAKE_PRIMARY', stageOrder: 3, laneOrder: 2 },
  { nodeCode: 'M_8', label: 'Machine 8', machineNumber: '8', nodeType: 'MACHINE', clusterGroup: 'INTAKE_PRIMARY', stageOrder: 3, laneOrder: 3 },
  { nodeCode: 'M_9', label: 'Machine 9 (Adkan)', machineNumber: '9', nodeType: 'MACHINE', clusterGroup: 'INTAKE_PRIMARY', stageOrder: 3, laneOrder: 4 },
  { nodeCode: 'M_11', label: 'Machine 11', machineNumber: '11', nodeType: 'MACHINE', clusterGroup: 'INTAKE_PRIMARY', stageOrder: 4, laneOrder: 2 },
  { nodeCode: 'M_41', label: 'Machine 41 (Adkan)', machineNumber: '41', nodeType: 'MACHINE', clusterGroup: 'INTAKE_PRIMARY', stageOrder: 4, laneOrder: 4 },
  { nodeCode: 'M_42', label: 'Machine 42 (Adkan)', machineNumber: '42', nodeType: 'MACHINE', clusterGroup: 'INTAKE_PRIMARY', stageOrder: 4, laneOrder: 5 },

  // Cluster 2: MAIN_MILLING
  { nodeCode: 'M_13', label: 'Machine 13', machineNumber: '13', nodeType: 'MACHINE', clusterGroup: 'MAIN_MILLING', stageOrder: 5, laneOrder: 1 },
  { nodeCode: 'M_16', label: 'Machine 16', machineNumber: '16', nodeType: 'MACHINE', clusterGroup: 'MAIN_MILLING', stageOrder: 5, laneOrder: 3 },
  { nodeCode: 'M_17', label: 'Machine 17', machineNumber: '17', nodeType: 'MACHINE', clusterGroup: 'MAIN_MILLING', stageOrder: 6, laneOrder: 2 },
  { nodeCode: 'M_12', label: 'Machine 12 (Dall)', machineNumber: '12', nodeType: 'MACHINE', clusterGroup: 'MAIN_MILLING', stageOrder: 6, laneOrder: 5 },
  { nodeCode: 'M_14', label: 'Machine 14 (Dall)', machineNumber: '14', nodeType: 'MACHINE', clusterGroup: 'MAIN_MILLING', stageOrder: 6, laneOrder: 6 },

  { nodeCode: 'M_18', label: 'Machine 18', machineNumber: '18', nodeType: 'MACHINE', clusterGroup: 'MAIN_MILLING', stageOrder: 7, laneOrder: 0 },
  { nodeCode: 'M_19', label: 'Machine 19', machineNumber: '19', nodeType: 'MACHINE', clusterGroup: 'MAIN_MILLING', stageOrder: 7, laneOrder: 1 },
  { nodeCode: 'M_20', label: 'Machine 20', machineNumber: '20', nodeType: 'MACHINE', clusterGroup: 'MAIN_MILLING', stageOrder: 7, laneOrder: 2 },
  { nodeCode: 'M_21', label: 'Machine 21', machineNumber: '21', nodeType: 'MACHINE', clusterGroup: 'MAIN_MILLING', stageOrder: 7, laneOrder: 3 },
  { nodeCode: 'M_22', label: 'Machine 22', machineNumber: '22', nodeType: 'MACHINE', clusterGroup: 'MAIN_MILLING', stageOrder: 7, laneOrder: 4 },
  { nodeCode: 'M_23', label: 'Machine 23', machineNumber: '23', nodeType: 'MACHINE', clusterGroup: 'MAIN_MILLING', stageOrder: 7, laneOrder: 5 },
  { nodeCode: 'M_15', label: 'Machine 15 (Dall, Oil)', machineNumber: '15', nodeType: 'MACHINE', clusterGroup: 'MAIN_MILLING', stageOrder: 7, laneOrder: 6 },

  { nodeCode: 'M_24', label: 'Machine 24', machineNumber: '24', nodeType: 'MACHINE', clusterGroup: 'MAIN_MILLING', stageOrder: 8, laneOrder: 0 },
  { nodeCode: 'M_25', label: 'Machine 25', machineNumber: '25', nodeType: 'MACHINE', clusterGroup: 'MAIN_MILLING', stageOrder: 8, laneOrder: 1 },
  { nodeCode: 'M_26', label: 'Machine 26', machineNumber: '26', nodeType: 'MACHINE', clusterGroup: 'MAIN_MILLING', stageOrder: 8, laneOrder: 2 },
  { nodeCode: 'M_27', label: 'Machine 27', machineNumber: '27', nodeType: 'MACHINE', clusterGroup: 'MAIN_MILLING', stageOrder: 8, laneOrder: 3 },
  { nodeCode: 'M_28', label: 'Machine 28', machineNumber: '28', nodeType: 'MACHINE', clusterGroup: 'MAIN_MILLING', stageOrder: 8, laneOrder: 4 },
  { nodeCode: 'M_29', label: 'Machine 29', machineNumber: '29', nodeType: 'MACHINE', clusterGroup: 'MAIN_MILLING', stageOrder: 8, laneOrder: 5 },
  { nodeCode: 'M_34', label: 'Machine 34 (Dall)', machineNumber: '34', nodeType: 'MACHINE', clusterGroup: 'MAIN_MILLING', stageOrder: 8, laneOrder: 6 },

  // Cluster 3: PATTI_BRANCH
  { nodeCode: 'M_31', label: 'Machine 31 (Dall)', machineNumber: '31', nodeType: 'MACHINE', clusterGroup: 'PATTI_BRANCH', stageOrder: 9, laneOrder: 1 },
  { nodeCode: 'TROLLY_PLUS_PATTI', label: 'Trolly + Patti', machineNumber: null, nodeType: 'PATTI', clusterGroup: 'PATTI_BRANCH', stageOrder: 10, laneOrder: 2 },
  { nodeCode: 'SAVNO_PATTI', label: 'Savno Patti', machineNumber: null, nodeType: 'PATTI', clusterGroup: 'PATTI_BRANCH', stageOrder: 9, laneOrder: 4 },
  { nodeCode: 'TROLLY_PATTI', label: 'Trolly Patti', machineNumber: null, nodeType: 'PATTI', clusterGroup: 'PATTI_BRANCH', stageOrder: 10, laneOrder: 4 },
  { nodeCode: 'TROLLY_71', label: '71 + Trolly', machineNumber: '71', nodeType: 'TROLLY', clusterGroup: 'PATTI_BRANCH', stageOrder: 9, laneOrder: 6 },
  { nodeCode: 'M_32', label: 'Machine 32', machineNumber: '32', nodeType: 'MACHINE', clusterGroup: 'PATTI_BRANCH', stageOrder: 10, laneOrder: 6 },
  { nodeCode: 'M_33', label: 'Machine 33', machineNumber: '33', nodeType: 'MACHINE', clusterGroup: 'PATTI_BRANCH', stageOrder: 10, laneOrder: 7 },

  { nodeCode: 'M_68', label: 'Machine 68', machineNumber: '68', nodeType: 'MACHINE', clusterGroup: 'PATTI_BRANCH', stageOrder: 11, laneOrder: 1 },
  { nodeCode: 'M_69', label: 'Machine 69', machineNumber: '69', nodeType: 'MACHINE', clusterGroup: 'PATTI_BRANCH', stageOrder: 11, laneOrder: 2 },
  { nodeCode: 'M_70', label: 'Machine 70', machineNumber: '70', nodeType: 'MACHINE', clusterGroup: 'PATTI_BRANCH', stageOrder: 11, laneOrder: 3 },
  // Struck-out reference targets from Step 16 (held inactive)
  { nodeCode: 'M_35_EXCLUDED', label: 'Machine 35 (Struck-out)', machineNumber: '35', nodeType: 'EQUIPMENT', clusterGroup: 'PATTI_BRANCH', stageOrder: 11, laneOrder: 4, isActive: false },
  { nodeCode: 'M_30_EXCLUDED', label: 'Machine 30 (Struck-out)', machineNumber: '30', nodeType: 'EQUIPMENT', clusterGroup: 'PATTI_BRANCH', stageOrder: 11, laneOrder: 5, isActive: false },
  { nodeCode: 'M_36_EXCLUDED', label: 'Machine 36 (Struck-out)', machineNumber: '36', nodeType: 'EQUIPMENT', clusterGroup: 'PATTI_BRANCH', stageOrder: 11, laneOrder: 6, isActive: false },

  // Cluster 4: WOOD_MTR
  { nodeCode: 'M_38', label: 'Machine 38 (Wood)', machineNumber: '38', nodeType: 'MACHINE', clusterGroup: 'WOOD_MTR', stageOrder: 10, laneOrder: 0 },
  { nodeCode: 'M_37', label: 'Machine 37 (Wood)', machineNumber: '37', nodeType: 'MACHINE', clusterGroup: 'WOOD_MTR', stageOrder: 10, laneOrder: 1 },
  { nodeCode: 'WOOD_HUB', label: 'Wood Stream', machineNumber: null, nodeType: 'STORAGE', clusterGroup: 'WOOD_MTR', stageOrder: 11, laneOrder: 7 },
  { nodeCode: 'M_74', label: 'Machine 74 (Pending)', machineNumber: '74', nodeType: 'MACHINE', clusterGroup: 'WOOD_MTR', stageOrder: 12, laneOrder: 5 },
  { nodeCode: 'M_75', label: 'Machine 75 (Pending)', machineNumber: '75', nodeType: 'MACHINE', clusterGroup: 'WOOD_MTR', stageOrder: 12, laneOrder: 6 },
  { nodeCode: 'MTR', label: 'MTR (Pending Clarification)', machineNumber: null, nodeType: 'EQUIPMENT', clusterGroup: 'WOOD_MTR', stageOrder: 13, laneOrder: 5 },
  { nodeCode: 'M_58', label: 'Machine 58 (Fatka - Pending)', machineNumber: '58', nodeType: 'MACHINE', clusterGroup: 'WOOD_MTR', stageOrder: 13, laneOrder: 6 },
  { nodeCode: 'M_57', label: 'Machine 57 (Dall - Pending)', machineNumber: '57', nodeType: 'MACHINE', clusterGroup: 'WOOD_MTR', stageOrder: 13, laneOrder: 7 },
  { nodeCode: 'WOOD_SORTEX_59', label: 'Wood Sortex 59', machineNumber: '59', nodeType: 'SORTEX', clusterGroup: 'WOOD_MTR', stageOrder: 12, laneOrder: 7 },

  // Cluster 5: SORTEX_POLISHING
  { nodeCode: 'FATKA_SORTEX_60', label: 'Fatka Sortex 60 (Dall)', machineNumber: '60', nodeType: 'SORTEX', clusterGroup: 'SORTEX_POLISHING', stageOrder: 12, laneOrder: 0 },
  { nodeCode: 'FATKA_SORTEX_61', label: 'Fatka Sortex 61 (Dall)', machineNumber: '61', nodeType: 'SORTEX', clusterGroup: 'SORTEX_POLISHING', stageOrder: 12, laneOrder: 1 },
  { nodeCode: 'FATKA_SORTEX_62', label: 'Fatka Sortex 62 (Dall)', machineNumber: '62', nodeType: 'SORTEX', clusterGroup: 'SORTEX_POLISHING', stageOrder: 12, laneOrder: 2 },
  { nodeCode: 'M_63', label: 'Machine 63 (Dall)', machineNumber: '63', nodeType: 'MACHINE', clusterGroup: 'SORTEX_POLISHING', stageOrder: 12, laneOrder: 3 },
  { nodeCode: 'M_64', label: 'Machine 64 (Dall / Wood)', machineNumber: '64', nodeType: 'MACHINE', clusterGroup: 'SORTEX_POLISHING', stageOrder: 12, laneOrder: 4 },

  { nodeCode: 'SAVNO_SORTEX_55', label: 'Savno Sortex 55', machineNumber: '55', nodeType: 'SORTEX', clusterGroup: 'SORTEX_POLISHING', stageOrder: 11, laneOrder: 7 },
  { nodeCode: 'SAVNO_SORTEX_56', label: 'Savno Sortex 56', machineNumber: '56', nodeType: 'SORTEX', clusterGroup: 'SORTEX_POLISHING', stageOrder: 11, laneOrder: 8 },

  { nodeCode: 'FATKA_SORTEX_53', label: 'Fatka Sortex 53', machineNumber: '53', nodeType: 'SORTEX', clusterGroup: 'SORTEX_POLISHING', stageOrder: 13, laneOrder: 0 },
  { nodeCode: 'SORTEX_47', label: 'Sortex 47', machineNumber: '47', nodeType: 'SORTEX', clusterGroup: 'SORTEX_POLISHING', stageOrder: 14, laneOrder: 0 },
  { nodeCode: 'REJECTION_77', label: 'Rejection-77', machineNumber: '77', nodeType: 'REJECTION_POINT', clusterGroup: 'SORTEX_POLISHING', stageOrder: 14, laneOrder: 1 },

  { nodeCode: 'SORTEX_80', label: 'Sortex-80', machineNumber: '80', nodeType: 'SORTEX', clusterGroup: 'SORTEX_POLISHING', stageOrder: 14, laneOrder: 7 },
  { nodeCode: 'REJECTION_76', label: 'Rejection-76', machineNumber: '76', nodeType: 'REJECTION_POINT', clusterGroup: 'SORTEX_POLISHING', stageOrder: 14, laneOrder: 8 },

  { nodeCode: 'FATKA_POLISHER_52', label: 'Fatka Polisher 52', machineNumber: '52', nodeType: 'POLISHER', clusterGroup: 'SORTEX_POLISHING', stageOrder: 13, laneOrder: 2 },
  { nodeCode: 'FATKA_POLISHER_54', label: 'Fatka Polisher 54', machineNumber: '54', nodeType: 'POLISHER', clusterGroup: 'SORTEX_POLISHING', stageOrder: 13, laneOrder: 3 },
  { nodeCode: 'REJECTION_67', label: 'Rejection-67', machineNumber: '67', nodeType: 'REJECTION_POINT', clusterGroup: 'SORTEX_POLISHING', stageOrder: 13, laneOrder: 4 },

  { nodeCode: 'SAVNO_POLISHER_51', label: 'Savno Polisher 51', machineNumber: '51', nodeType: 'POLISHER', clusterGroup: 'SORTEX_POLISHING', stageOrder: 13, laneOrder: 5 },
  { nodeCode: 'SAVNO_POLISHER_53', label: 'Savno Polisher 53', machineNumber: '53', nodeType: 'POLISHER', clusterGroup: 'SORTEX_POLISHING', stageOrder: 13, laneOrder: 6 },
  { nodeCode: 'REJECTION_65', label: 'Rejection-65', machineNumber: '65', nodeType: 'REJECTION_POINT', clusterGroup: 'SORTEX_POLISHING', stageOrder: 13, laneOrder: 7 },
  { nodeCode: 'REJECTION_66', label: 'Rejection-66', machineNumber: '66', nodeType: 'REJECTION_POINT', clusterGroup: 'SORTEX_POLISHING', stageOrder: 13, laneOrder: 8 },

  { nodeCode: 'M_49', label: 'Machine 49 (Savno Output)', machineNumber: '49', nodeType: 'MATERIAL_OUTPUT', clusterGroup: 'SORTEX_POLISHING', stageOrder: 14, laneOrder: 5 },
  { nodeCode: 'M_50', label: 'Machine 50 (Fatka Output)', machineNumber: '50', nodeType: 'MATERIAL_OUTPUT', clusterGroup: 'SORTEX_POLISHING', stageOrder: 14, laneOrder: 2 },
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
    clientStepRef: 'DESI-Step-1',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 2: 1, 2, 3 -> 4 + Trolly
  ...expandGroup(['M_1', 'M_2', 'M_3'], ['TROLLY_4'], {
    connectionType: 'MERGING',
    allowedMaterialClassifications: ['RAW', 'KACHHA'],
    materialLabel: '4 + Trolly',
    clientStepRef: 'DESI-Step-2',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 3: Trolly -> 6, 7, 8, 11 and Dall-5, Adkan-9
  ...expandGroup(['TROLLY_4'], ['M_6', 'M_7', 'M_8', 'M_11'], {
    connectionType: 'BRANCHING',
    allowedMaterialClassifications: ['RAW', 'INTERMEDIATE'],
    materialLabel: 'Main Stream',
    clientStepRef: 'DESI-Step-3',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['TROLLY_4'], ['M_5'], {
    connectionType: 'MATERIAL_SEPARATION',
    allowedMaterialClassifications: ['DALL'],
    materialLabel: 'Dall-5',
    clientStepRef: 'DESI-Step-3',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['TROLLY_4'], ['M_9'], {
    connectionType: 'MATERIAL_SEPARATION',
    allowedMaterialClassifications: ['ADKAN'],
    materialLabel: 'Adkan-9',
    clientStepRef: 'DESI-Step-3',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 4: 6, 7, 8, 11 -> 13, 16
  ...expandGroup(['M_6', 'M_7', 'M_8', 'M_11'], ['M_13', 'M_16'], {
    connectionType: 'BRANCHING',
    allowedMaterialClassifications: ['RAW', 'INTERMEDIATE'],
    materialLabel: 'To 13, 16',
    clientStepRef: 'DESI-Step-4',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 5: 13, 16 -> 17 (side note: Dall 12, 14)
  ...expandGroup(['M_13', 'M_16'], ['M_17'], {
    connectionType: 'MERGING',
    allowedMaterialClassifications: ['INTERMEDIATE'],
    materialLabel: 'To 17',
    clientStepRef: 'DESI-Step-5',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['M_13', 'M_16'], ['M_12', 'M_14'], {
    connectionType: 'MATERIAL_SEPARATION',
    allowedMaterialClassifications: ['DALL'],
    materialLabel: 'Dall 12, 14 (Side Note)',
    clientStepRef: 'DESI-Step-5',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 6: 17 -> 18..23 (Dall 12, 14)
  ...expandGroup(['M_17'], ['M_18', 'M_19', 'M_20', 'M_21', 'M_22', 'M_23'], {
    connectionType: 'BRANCHING',
    allowedMaterialClassifications: ['INTERMEDIATE'],
    materialLabel: 'To 18–23',
    clientStepRef: 'DESI-Step-6',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['M_17'], ['M_12', 'M_14'], {
    connectionType: 'MATERIAL_SEPARATION',
    allowedMaterialClassifications: ['DALL'],
    materialLabel: 'Dall 12, 14',
    clientStepRef: 'DESI-Step-6',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 7: 18..23 -> 25, 26, 24, 29, 27, 28 (Dall-34)
  ...expandGroup(['M_18', 'M_19', 'M_20', 'M_21', 'M_22', 'M_23'], ['M_24', 'M_25', 'M_26', 'M_27', 'M_28', 'M_29'], {
    connectionType: 'BRANCHING',
    allowedMaterialClassifications: ['INTERMEDIATE'],
    materialLabel: 'To 24–29 (Pending 1:1 vs N:M)',
    clientStepRef: 'DESI-Step-7',
    verificationStatus: 'VERIFIED',
    isActive: true,
    routingCondition: { groupMode: 'OPERATOR_SELECTED' },
  }),
  ...expandGroup(['M_18', 'M_19', 'M_20', 'M_21', 'M_22', 'M_23'], ['M_34'], {
    connectionType: 'MATERIAL_SEPARATION',
    allowedMaterialClassifications: ['DALL'],
    materialLabel: 'Dall-34',
    clientStepRef: 'DESI-Step-7',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 8: 6, 8 -> 11, Adkan 41, 42
  ...expandGroup(['M_6', 'M_8'], ['M_11'], {
    connectionType: 'MERGING',
    allowedMaterialClassifications: ['INTERMEDIATE'],
    materialLabel: 'To 11',
    clientStepRef: 'DESI-Step-8',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['M_6', 'M_8'], ['M_41', 'M_42'], {
    connectionType: 'MATERIAL_SEPARATION',
    allowedMaterialClassifications: ['ADKAN'],
    materialLabel: 'Adkan 41, 42',
    clientStepRef: 'DESI-Step-8',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 9: 24..29 -> 31 Dall
  ...expandGroup(['M_24', 'M_25', 'M_26', 'M_27', 'M_28', 'M_29'], ['M_31'], {
    connectionType: 'MERGING',
    allowedMaterialClassifications: ['DALL', 'INTERMEDIATE'],
    materialLabel: '31 Dall',
    clientStepRef: 'DESI-Step-9',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 10: 31 -> Trolly + Patti
  ...expandGroup(['M_31'], ['TROLLY_PLUS_PATTI'], {
    connectionType: 'NORMAL_TRANSFER',
    allowedMaterialClassifications: ['DALL'],
    materialLabel: '31 → Trolly + Patti',
    clientStepRef: 'DESI-Step-10',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 11: 12, 14 -> 15 Dall, oil
  ...expandGroup(['M_12', 'M_14'], ['M_15'], {
    connectionType: 'MERGING',
    allowedMaterialClassifications: ['DALL', 'OIL'],
    materialLabel: '15 Dall, oil',
    clientStepRef: 'DESI-Step-11',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 12: 15, 34 -> Trolly + Patti, Wood 38, 37
  ...expandGroup(['M_15', 'M_34'], ['TROLLY_PLUS_PATTI'], {
    connectionType: 'MERGING',
    allowedMaterialClassifications: ['DALL', 'OIL'],
    materialLabel: 'Trolly + Patti',
    clientStepRef: 'DESI-Step-12',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['M_15', 'M_34'], ['M_38', 'M_37'], {
    connectionType: 'MATERIAL_SEPARATION',
    allowedMaterialClassifications: ['WOOD'],
    materialLabel: 'Wood 38, 37',
    clientStepRef: 'DESI-Step-12',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 13: Savno Patti -> Trolly + Patti (Wood 38, 37)
  ...expandGroup(['SAVNO_PATTI'], ['TROLLY_PLUS_PATTI'], {
    connectionType: 'NORMAL_TRANSFER',
    allowedMaterialClassifications: ['SAVNO'],
    materialLabel: 'Savno Patti → Trolly + Patti',
    clientStepRef: 'DESI-Step-13',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['SAVNO_PATTI'], ['M_38', 'M_37'], {
    connectionType: 'MATERIAL_SEPARATION',
    allowedMaterialClassifications: ['WOOD'],
    materialLabel: 'Wood 38, 37',
    clientStepRef: 'DESI-Step-13',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 14: 71 + Trolly -> 32, 33
  ...expandGroup(['TROLLY_71'], ['M_32', 'M_33'], {
    connectionType: 'BRANCHING',
    allowedMaterialClassifications: ['SAVNO', 'INTERMEDIATE'],
    materialLabel: '71 + Trolly → 32, 33',
    clientStepRef: 'DESI-Step-14',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 15: 32, 33 -> 55, 56
  ...expandGroup(['M_32', 'M_33'], ['SAVNO_SORTEX_55', 'SAVNO_SORTEX_56'], {
    connectionType: 'BRANCHING',
    allowedMaterialClassifications: ['SAVNO', 'INTERMEDIATE'],
    materialLabel: 'To Savno Sortex 55, 56',
    clientStepRef: 'DESI-Step-15',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 16: Trolly Patti -> 68, 69, 70 (struck-out Wood 35, Dall 30, 35, 36 EXCLUDED)
  ...expandGroup(['TROLLY_PATTI'], ['M_68', 'M_69', 'M_70'], {
    connectionType: 'BRANCHING',
    allowedMaterialClassifications: ['DALL', 'INTERMEDIATE'],
    materialLabel: 'Trolly Patti → 68, 69, 70',
    clientStepRef: 'DESI-Step-16',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['TROLLY_PATTI'], ['M_35_EXCLUDED', 'M_30_EXCLUDED', 'M_36_EXCLUDED'], {
    connectionType: 'NORMAL_TRANSFER',
    allowedMaterialClassifications: ['WOOD', 'DALL'],
    materialLabel: 'Struck-out (Wood 35 / Dall 30,35,36)',
    clientStepRef: 'DESI-Step-16',
    verificationStatus: 'STRUCK_OUT_EXCLUDED',
    isActive: false,
    clarificationNote: 'Struck-out in client sheet. Must never be activated.',
  }),
  // Step 17: 68, 69, 70 -> Dall 60, 61, 62; Dall 63, 64
  ...expandGroup(['M_68', 'M_69', 'M_70'], ['FATKA_SORTEX_60', 'FATKA_SORTEX_61', 'FATKA_SORTEX_62', 'M_63', 'M_64'], {
    connectionType: 'BRANCHING',
    allowedMaterialClassifications: ['DALL', 'FATKA'],
    materialLabel: 'Dall 60,61,62 & 63,64',
    clientStepRef: 'DESI-Step-17',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 18: Wood -> Intake, 38, 37, 64, 74, 75 -> MTR; -> Fatka 58, Wood-59, Dall 57 (PENDING_CLARIFICATION)
  ...expandGroup(['M_38', 'M_37', 'M_64', 'M_74', 'M_75'], ['MTR'], {
    connectionType: 'MERGING',
    allowedMaterialClassifications: ['WOOD', 'DALL'],
    materialLabel: 'Wood → MTR (Pending Clarification)',
    clientStepRef: 'DESI-Step-18',
    verificationStatus: 'PENDING_CLARIFICATION',
    isActive: false,
    clarificationNote: 'Ambiguous grouping and routing; meaning of MTR unconfirmed.',
  }),
  ...expandGroup(['MTR'], ['M_58', 'WOOD_SORTEX_59', 'M_57'], {
    connectionType: 'MATERIAL_SEPARATION',
    allowedMaterialClassifications: ['FATKA', 'WOOD', 'DALL'],
    materialLabel: 'MTR → Fatka 58, Wood-59, Dall 57 (Pending)',
    clientStepRef: 'DESI-Step-18',
    verificationStatus: 'PENDING_CLARIFICATION',
    isActive: false,
    clarificationNote: 'Pending client confirmation on Step 18 routing.',
  }),
  // Step 19: Wood Sortex 59 -> Sortex-80, Rejection-76
  ...expandGroup(['WOOD_SORTEX_59'], ['SORTEX_80'], {
    connectionType: 'NORMAL_TRANSFER',
    allowedMaterialClassifications: ['WOOD', 'FINISHED'],
    materialLabel: 'Sortex-80',
    clientStepRef: 'DESI-Step-19',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['WOOD_SORTEX_59'], ['REJECTION_76'], {
    connectionType: 'REJECTION',
    allowedMaterialClassifications: ['REJECTION'],
    materialLabel: 'Rejection-76',
    clientStepRef: 'DESI-Step-19',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 20: Fatka Sortex 53 -> Sortex 47, Rejection-77
  ...expandGroup(['FATKA_SORTEX_53'], ['SORTEX_47'], {
    connectionType: 'NORMAL_TRANSFER',
    allowedMaterialClassifications: ['FATKA', 'FINISHED'],
    materialLabel: 'Sortex 47',
    clientStepRef: 'DESI-Step-20',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['FATKA_SORTEX_53'], ['REJECTION_77'], {
    connectionType: 'REJECTION',
    allowedMaterialClassifications: ['REJECTION'],
    materialLabel: 'Rejection-77',
    clientStepRef: 'DESI-Step-20',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 21: Fatka Sortex 60, 61, 62 -> 52, 54, Rejection-67
  ...expandGroup(['FATKA_SORTEX_60', 'FATKA_SORTEX_61', 'FATKA_SORTEX_62'], ['FATKA_POLISHER_52', 'FATKA_POLISHER_54'], {
    connectionType: 'BRANCHING',
    allowedMaterialClassifications: ['FATKA', 'DALL'],
    materialLabel: 'To Fatka Polisher 52, 54',
    clientStepRef: 'DESI-Step-21',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['FATKA_SORTEX_60', 'FATKA_SORTEX_61', 'FATKA_SORTEX_62'], ['REJECTION_67'], {
    connectionType: 'REJECTION',
    allowedMaterialClassifications: ['REJECTION'],
    materialLabel: 'Rejection-67',
    clientStepRef: 'DESI-Step-21',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 22: Savno Sortex 55, 56 -> 51, 53, Rejection-65, 66
  ...expandGroup(['SAVNO_SORTEX_55', 'SAVNO_SORTEX_56'], ['SAVNO_POLISHER_51', 'SAVNO_POLISHER_53'], {
    connectionType: 'BRANCHING',
    allowedMaterialClassifications: ['SAVNO', 'DALL'],
    materialLabel: 'To Savno Polisher 51, 53',
    clientStepRef: 'DESI-Step-22',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  ...expandGroup(['SAVNO_SORTEX_55', 'SAVNO_SORTEX_56'], ['REJECTION_65', 'REJECTION_66'], {
    connectionType: 'REJECTION',
    allowedMaterialClassifications: ['REJECTION'],
    materialLabel: 'Rejection-65, 66',
    clientStepRef: 'DESI-Step-22',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 23: Savno Polisher 51, 53 -> 49
  ...expandGroup(['SAVNO_POLISHER_51', 'SAVNO_POLISHER_53'], ['M_49'], {
    connectionType: 'FINAL_OUTPUT',
    allowedMaterialClassifications: ['SAVNO', 'FINISHED'],
    materialLabel: 'Savno Polisher → 49',
    clientStepRef: 'DESI-Step-23',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
  // Step 24: Fatka Polisher 52, 54 -> 50
  ...expandGroup(['FATKA_POLISHER_52', 'FATKA_POLISHER_54'], ['M_50'], {
    connectionType: 'FINAL_OUTPUT',
    allowedMaterialClassifications: ['FATKA', 'FINISHED'],
    materialLabel: 'Fatka Polisher → 50',
    clientStepRef: 'DESI-Step-24',
    verificationStatus: 'VERIFIED',
    isActive: true,
  }),
];

const clarifications = [
  {
    clientStepRef: 'DESI-Step-2 & Step-14',
    category: 'TERMINOLOGY',
    title: 'Meaning of "4 + Trolly" and "71 + Trolly"',
    description: 'Confirm whether "+" represents combined equipment, sequential transfer, or parallel destinations.',
    affectedNodes: ['TROLLY_4', 'TROLLY_71'],
    status: 'OPEN',
  },
  {
    clientStepRef: 'DESI-Step-7',
    category: 'GROUP_CARDINALITY',
    title: 'Group Routing Cardinality (18–23 → 24–29)',
    description: 'Confirm whether 18,19,20,21,22,23 → 25,26,24,29,27,28 is 1-to-1 paired routing, all-to-all, or operator-selected.',
    affectedNodes: ['M_18', 'M_19', 'M_20', 'M_21', 'M_22', 'M_23', 'M_24', 'M_25', 'M_26', 'M_27', 'M_28', 'M_29'],
    status: 'OPEN',
  },
  {
    clientStepRef: 'DESI-Step-11',
    category: 'OPERATIONAL_RULE',
    title: 'Role of "oil" at Machine 15',
    description: 'Confirm whether oil in "12, 14 → 15 Dall, oil" is an added input material, an output, or a processing operation.',
    affectedNodes: ['M_12', 'M_14', 'M_15'],
    status: 'OPEN',
  },
  {
    clientStepRef: 'DESI-Step-16',
    category: 'STRUCK_OUT',
    title: 'Struck-out Wood 35 & Dall 30, 35, 36',
    description: 'Step 16 struck-out destinations (Wood 35, Dall 30, 35, 36) are stored as STRUCK_OUT_EXCLUDED and cannot be activated.',
    affectedNodes: ['M_35_EXCLUDED', 'M_30_EXCLUDED', 'M_36_EXCLUDED'],
    status: 'EXCLUDED',
  },
  {
    clientStepRef: 'DESI-Step-18',
    category: 'AMBIGUOUS_ROUTE',
    title: 'Wood & MTR Section Routing and Meaning of "MTR"',
    description: 'Step 18 ("Wood → Intake, 38, 37, 64, 74, 75 → MTR; → Fatka 58, Wood-59, Dall 57") has ambiguous grouping and unconfirmed MTR expansion. Kept inactive.',
    affectedNodes: ['M_38', 'M_37', 'M_64', 'M_74', 'M_75', 'MTR', 'M_58', 'WOOD_SORTEX_59', 'M_57'],
    status: 'OPEN',
  },
  {
    clientStepRef: 'DESI-Step-20 & Step-22/23',
    category: 'DUAL_ROLE_MACHINE',
    title: 'Machine 53 Dual Role (Fatka Sortex 53 vs. Savno Polisher 53)',
    description: 'Machine 53 appears as Fatka Sortex 53 (Step 20) and Savno Polisher 51, 53 (Steps 22–23). Kept as distinct nodes pending client verification.',
    affectedNodes: ['FATKA_SORTEX_53', 'SAVNO_POLISHER_53'],
    status: 'OPEN',
  },
  {
    clientStepRef: 'DESI-Step-17 & Step-18',
    category: 'DUAL_ROLE_MACHINE',
    title: 'Machine 64 Dual Role (Dall vs. Wood)',
    description: 'Machine 64 appears in Step 17 (Dall 63, 64) and Step 18 (Wood-related routing). Confirm exact material scope.',
    affectedNodes: ['M_64'],
    status: 'OPEN',
  },
];

module.exports = {
  millCode: 'DESI_MILL',
  millName: 'Desi Mill',
  millCategory: 'DESI_MILL',
  workflowCode: 'DESI_WORKFLOW',
  workflowName: 'Desi Mill Production Workflow (24 Steps)',
  nodes,
  connections,
  clarifications,
};
