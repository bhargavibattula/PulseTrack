const mongoose = require('mongoose');

const MATERIAL_CLASSIFICATIONS = [
  'RAW',
  'KACHHA',
  'DALL',
  'ADKAN',
  'GHUND',
  'WOOD',
  'FATKA',
  'SAVNO',
  'CHUNNI',
  'OIL',
  'REJECTION',
  'RETURN',
  'FINISHED',
  'INTERMEDIATE',
  'BYPRODUCT',
  'OTHER',
];

const materialSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    type: { type: String, required: true }, // Legacy compatibility: 'RAW', 'INTERMEDIATE', 'GOTA', 'FINISHED', 'BYPRODUCT'
    classification: {
      type: String,
      enum: MATERIAL_CLASSIFICATIONS,
      default: 'INTERMEDIATE',
    },
    mill: { type: mongoose.Schema.Types.ObjectId, ref: 'Unit', default: null }, // Null = shared across mills
    unitOfMeasure: { type: String, required: true, default: 'KG' },
    description: { type: String, default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

materialSchema.statics.CLASSIFICATIONS = MATERIAL_CLASSIFICATIONS;

module.exports = mongoose.model('Material', materialSchema);
