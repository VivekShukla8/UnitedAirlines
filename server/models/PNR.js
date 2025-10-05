const mongoose = require('mongoose');

const pnrSchema = new mongoose.Schema({
  company_id: {
    type: String,
    required: true
  },
  flight_number: {
    type: String,
    required: true
  },
  scheduled_departure_date_local: {
    type: Date,
    required: true
  },
  scheduled_departure_station_code: {
    type: String,
    required: true
  },
  scheduled_arrival_station_code: {
    type: String,
    required: true
  },
  record_locator: {
    type: String,
    required: true
  },
  pnr_creation_date: {
    type: Date,
    required: true
  },
  total_pax: {
    type: Number,
    required: true
  },
  is_child: {
    type: String,
    required: true
  },
  basic_economy_ind: {
    type: Number,
    required: true,
    min: 0,
    max: 1
  },
  is_stroller_user: {
    type: String,
    required: true
  },
  lap_child_count: {
    type: Number,
    required: true,
    min: 0
  }
}, {
  timestamps: true
});

// Indexes
pnrSchema.index({ flight_number: 1, scheduled_departure_date_local: 1 });
pnrSchema.index({ record_locator: 1 });

module.exports = mongoose.model('PNR', pnrSchema);
