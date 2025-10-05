const mongoose = require('mongoose');

const processingStateSchema = new mongoose.Schema({
  dataType: {
    type: String,
    required: true,
    enum: ['flights', 'pnr', 'pnr-remarks', 'bags', 'airports']
  },
  uploadedDataId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'UploadedData'
  },
  lastIndex: {
    type: Number,
    default: 0
  },
  total: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['pending', 'in_progress', 'completed'],
    default: 'pending'
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

processingStateSchema.index({ dataType: 1 });

module.exports = mongoose.model('ProcessingState', processingStateSchema);


