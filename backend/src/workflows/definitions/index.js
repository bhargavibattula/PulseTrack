const applWorkflow = require('./applWorkflow');
const butlerWorkflow = require('./butlerWorkflow');
const desiWorkflow = require('./desiWorkflow');

const MILL_WORKFLOWS = [applWorkflow, butlerWorkflow, desiWorkflow];

const PORWAL_MATERIALS = [
  { code: 'RAW_TOOR', name: 'Raw Material (Toor)', type: 'RAW', classification: 'RAW', unitOfMeasure: 'KG' },
  { code: 'KACHHA', name: 'Kachha (Raw)', type: 'RAW', classification: 'KACHHA', unitOfMeasure: 'KG' },
  { code: 'DALL', name: 'Dall', type: 'FINISHED', classification: 'DALL', unitOfMeasure: 'KG' },
  { code: 'ADKAN', name: 'Adkan', type: 'INTERMEDIATE', classification: 'ADKAN', unitOfMeasure: 'KG' },
  { code: 'GHUND', name: 'Ghund', type: 'INTERMEDIATE', classification: 'GHUND', unitOfMeasure: 'KG' },
  { code: 'WOOD', name: 'Wood', type: 'INTERMEDIATE', classification: 'WOOD', unitOfMeasure: 'KG' },
  { code: 'FATKA', name: 'Fatka', type: 'GOTA', classification: 'FATKA', unitOfMeasure: 'KG' },
  { code: 'SAVNO', name: 'Savno', type: 'FINISHED', classification: 'SAVNO', unitOfMeasure: 'KG' },
  { code: 'CHUNNI', name: 'Chunni', type: 'BYPRODUCT', classification: 'CHUNNI', unitOfMeasure: 'KG' },
  { code: 'OIL', name: 'Oil (Processing Input)', type: 'INTERMEDIATE', classification: 'OIL', unitOfMeasure: 'KG' },
  { code: 'REJECTION', name: 'Rejection Material', type: 'BYPRODUCT', classification: 'REJECTION', unitOfMeasure: 'KG' },
  { code: 'RETURN_MATERIAL', name: 'Return Material', type: 'RAW', classification: 'RETURN', unitOfMeasure: 'KG' },
  { code: 'FINISHED_PRODUCT', name: 'Finished Product', type: 'FINISHED', classification: 'FINISHED', unitOfMeasure: 'KG' },
  { code: 'INTERMEDIATE_STOCK', name: 'Intermediate Material', type: 'INTERMEDIATE', classification: 'INTERMEDIATE', unitOfMeasure: 'KG' },
];

module.exports = {
  MILL_WORKFLOWS,
  PORWAL_MATERIALS,
  applWorkflow,
  butlerWorkflow,
  desiWorkflow,
};
