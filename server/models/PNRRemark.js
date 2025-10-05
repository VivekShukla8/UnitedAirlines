const mongoose = require('mongoose');

const pnrRemarkSchema = new mongoose.Schema({
  record_locator: {
    type: String,
    required: true
  },
  pnr_creation_date: {
    type: Date,
    required: true
  },
  flight_number: {
    type: String,
    required: true
  },
  special_service_request: {
    type: String,
    required: true
  },
  request_type: {
    type: String,
    required: false
  }
}, {
  timestamps: true
});

// Indexes
pnrRemarkSchema.index({ record_locator: 1 });
pnrRemarkSchema.index({ flight_number: 1 });
pnrRemarkSchema.index({ special_service_request: 1 });

module.exports = mongoose.model('PNRRemark', pnrRemarkSchema);
