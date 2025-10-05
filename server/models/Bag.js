const mongoose = require('mongoose');

const bagSchema = new mongoose.Schema({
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
  bag_tag_unique_number: {
    type: String,
    required: true
  },
  bag_tag_issue_date: {
    type: Date,
    required: true
  },
  bag_type: {
    type: String,
    required: true
  }
}, {
  timestamps: true
});

// Indexes
bagSchema.index({ flight_number: 1, scheduled_departure_date_local: 1 });
bagSchema.index({ bag_tag_unique_number: 1 });
bagSchema.index({ bag_type: 1 });

module.exports = mongoose.model('Bag', bagSchema);
