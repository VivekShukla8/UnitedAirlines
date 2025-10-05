const express = require('express');
const router = express.Router();
const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs');
const path = require('path');
const moment = require('moment');

// Import models
const Flight = require('../models/Flight');
const PNR = require('../models/PNR');
const PNRRemark = require('../models/PNRRemark');
const Bag = require('../models/Bag');
const Airport = require('../models/Airport');

// Configure multer for file uploads
const upload = multer({
  dest: 'uploads/',
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'), false);
    }
  }
});

// Upload and process CSV files
router.post('/csv', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { dataType } = req.body;
    const filePath = req.file.path;

    let result;
    switch (dataType) {
      case 'flights':
        result = await processFlightData(filePath);
        break;
      case 'pnr':
        result = await processPNRData(filePath);
        break;
      case 'pnr-remarks':
        result = await processPNRRemarkData(filePath);
        break;
      case 'bags':
        result = await processBagData(filePath);
        break;
      case 'airports':
        result = await processAirportData(filePath);
        break;
      default:
        return res.status(400).json({ error: 'Invalid data type specified' });
    }

    // Clean up uploaded file
    fs.unlinkSync(filePath);

    res.json({
      success: true,
      message: `Successfully processed ${dataType} data`,
      recordsProcessed: result.recordsProcessed,
      recordsInserted: result.recordsInserted,
      errors: result.errors
    });

  } catch (error) {
    console.error('Error processing CSV:', error);
    
    // Clean up uploaded file if it exists
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    res.status(500).json({ error: 'Failed to process CSV file' });
  }
});

// Process flight data
async function processFlightData(filePath) {
  const records = [];
  const errors = [];

  return new Promise((resolve, reject) => {
    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (row) => {
        try {
          // Validate required fields
          if (!row.company_id || !row.flight_number || !row.scheduled_departure_date_local) {
            throw new Error('Missing required fields');
          }

          const flightData = {
            company_id: row.company_id,
            flight_number: row.flight_number,
            scheduled_departure_date_local: moment(row.scheduled_departure_date_local).isValid() ? 
              moment(row.scheduled_departure_date_local).toDate() : new Date(row.scheduled_departure_date_local),
            scheduled_departure_station_code: row.scheduled_departure_station_code,
            scheduled_arrival_station_code: row.scheduled_arrival_station_code,
            scheduled_departure_datetime_local: moment(row.scheduled_departure_datetime_local).isValid() ? 
              moment(row.scheduled_departure_datetime_local).toDate() : new Date(row.scheduled_departure_datetime_local),
            scheduled_arrival_datetime_local: moment(row.scheduled_arrival_datetime_local).isValid() ? 
              moment(row.scheduled_arrival_datetime_local).toDate() : new Date(row.scheduled_arrival_datetime_local),
            actual_departure_datetime_local: row.actual_departure_datetime_local ? 
              (moment(row.actual_departure_datetime_local).isValid() ? 
                moment(row.actual_departure_datetime_local).toDate() : new Date(row.actual_departure_datetime_local)) : null,
            actual_arrival_datetime_local: row.actual_arrival_datetime_local ? 
              (moment(row.actual_arrival_datetime_local).isValid() ? 
                moment(row.actual_arrival_datetime_local).toDate() : new Date(row.actual_arrival_datetime_local)) : null,
            total_seats: parseInt(row.total_seats) || 0,
            fleet_type: row.fleet_type || '',
            carrier: row.carrier || '',
            scheduled_ground_time_minutes: parseInt(row.scheduled_ground_time_minutes) || 0,
            actual_ground_time_minutes: row.actual_ground_time_minutes ? 
              parseInt(row.actual_ground_time_minutes) : null,
            minimum_turn_minutes: parseInt(row.minimum_turn_minutes) || 0
          };

          // Calculate derived fields
          if (flightData.actual_departure_datetime_local && flightData.scheduled_departure_datetime_local) {
            flightData.departure_delay_minutes = moment(flightData.actual_departure_datetime_local)
              .diff(moment(flightData.scheduled_departure_datetime_local), 'minutes');
          }

          if (flightData.scheduled_ground_time_minutes && flightData.minimum_turn_minutes) {
            flightData.ground_time_ratio = flightData.scheduled_ground_time_minutes / flightData.minimum_turn_minutes;
          }

          records.push(flightData);
        } catch (error) {
          console.error('Error processing flight row:', error.message, 'Row data:', row);
          errors.push({ row, error: error.message });
        }
      })
      .on('end', async () => {
        try {
          let insertedCount = 0;
          for (const record of records) {
            try {
              await Flight.create(record);
              insertedCount++;
            } catch (error) {
              errors.push({ record, error: error.message });
            }
          }

          resolve({
            recordsProcessed: records.length,
            recordsInserted: insertedCount,
            errors
          });
        } catch (error) {
          reject(error);
        }
      })
      .on('error', reject);
  });
}

// Process PNR data
async function processPNRData(filePath) {
  const records = [];
  const errors = [];

  return new Promise((resolve, reject) => {
    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (row) => {
        try {
          // Validate required fields
          if (!row.record_locator || !row.company_id || !row.flight_number || !row.scheduled_departure_date_local || !row.scheduled_departure_station_code || !row.scheduled_arrival_station_code) {
            throw new Error('Missing required fields: record_locator, company_id, flight_number, scheduled_departure_date_local, scheduled_departure_station_code, scheduled_arrival_station_code');
          }

          const pnrData = {
            company_id: row.company_id,
            flight_number: row.flight_number,
            scheduled_departure_date_local: moment(row.scheduled_departure_date_local).isValid() ? 
              moment(row.scheduled_departure_date_local).toDate() : new Date(row.scheduled_departure_date_local),
            scheduled_departure_station_code: row.scheduled_departure_station_code,
            scheduled_arrival_station_code: row.scheduled_arrival_station_code,
            record_locator: row.record_locator,
            pnr_creation_date: moment(row.pnr_creation_date).isValid() ? 
              moment(row.pnr_creation_date).toDate() : new Date(row.pnr_creation_date),
            total_pax: parseInt(row.total_pax),
            lap_child_count: parseInt(row.lap_child_count) || 0,
            is_child: row.is_child,
            basic_economy_pax: parseInt(row.basic_economy_pax) || 0,
            is_stroller_user: row.is_stroller_user
          };

          records.push(pnrData);
        } catch (error) {
          errors.push({ row, error: error.message });
        }
      })
      .on('end', async () => {
        try {
          let insertedCount = 0;
          for (const record of records) {
            try {
              await PNR.create(record);
              insertedCount++;
            } catch (error) {
              errors.push({ record, error: error.message });
            }
          }

          resolve({
            recordsProcessed: records.length,
            recordsInserted: insertedCount,
            errors
          });
        } catch (error) {
          reject(error);
        }
      })
      .on('error', reject);
  });
}

// Process PNR remark data
async function processPNRRemarkData(filePath) {
  const records = [];
  const errors = [];

  return new Promise((resolve, reject) => {
    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (row) => {
        try {
          // Validate required fields
          if (!row.record_locator || !row.special_service_request || !row.pnr_creation_date || !row.flight_number) {
            throw new Error('Missing required fields: record_locator, special_service_request, pnr_creation_date, flight_number');
          }

          const remarkData = {
            record_locator: row.record_locator,
            pnr_creation_date: moment(row.pnr_creation_date).isValid() ? 
              moment(row.pnr_creation_date).toDate() : new Date(row.pnr_creation_date),
            flight_number: row.flight_number,
            special_service_request: row.special_service_request,
            request_type: categorizeSpecialRequest(row.special_service_request)
          };

          records.push(remarkData);
        } catch (error) {
          errors.push({ row, error: error.message });
        }
      })
      .on('end', async () => {
        try {
          let insertedCount = 0;
          for (const record of records) {
            try {
              await PNRRemark.create(record);
              insertedCount++;
            } catch (error) {
              errors.push({ record, error: error.message });
            }
          }

          resolve({
            recordsProcessed: records.length,
            recordsInserted: insertedCount,
            errors
          });
        } catch (error) {
          reject(error);
        }
      })
      .on('error', reject);
  });
}

// Process bag data
async function processBagData(filePath) {
  const records = [];
  const errors = [];

  return new Promise((resolve, reject) => {
    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (row) => {
        try {
          // Validate required fields
          if (!row.bag_tag_unique_number || !row.bag_type) {
            throw new Error('Missing required fields: bag_tag_unique_number or bag_type');
          }

          const bagData = {
            company_id: row.company_id || '',
            flight_number: row.flight_number || '',
            scheduled_departure_date_local: moment(row.scheduled_departure_date_local).isValid() ? 
              moment(row.scheduled_departure_date_local).toDate() : new Date(row.scheduled_departure_date_local),
            scheduled_departure_station_code: row.scheduled_departure_station_code || '',
            scheduled_arrival_station_code: row.scheduled_arrival_station_code || '',
            bag_tag_unique_number: row.bag_tag_unique_number,
            bag_tag_issue_date: moment(row.bag_tag_issue_date).isValid() ? 
              moment(row.bag_tag_issue_date).toDate() : new Date(row.bag_tag_issue_date),
            bag_type: row.bag_type,
            is_hot_transfer: row.bag_type === 'Transfer' && 
              moment(row.bag_tag_issue_date).diff(moment(row.scheduled_departure_date_local), 'minutes') < 30
          };

          records.push(bagData);
        } catch (error) {
          errors.push({ row, error: error.message });
        }
      })
      .on('end', async () => {
        try {
          let insertedCount = 0;
          for (const record of records) {
            try {
              await Bag.create(record);
              insertedCount++;
            } catch (error) {
              errors.push({ record, error: error.message });
            }
          }

          resolve({
            recordsProcessed: records.length,
            recordsInserted: insertedCount,
            errors
          });
        } catch (error) {
          reject(error);
        }
      })
      .on('error', reject);
  });
}

// Process airport data
async function processAirportData(filePath) {
  const records = [];
  const errors = [];

  return new Promise((resolve, reject) => {
    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (row) => {
        try {
          // Validate required fields
          if (!row.airport_iata_code || !row.iso_country_code) {
            throw new Error('Missing required fields: airport_iata_code or iso_country_code');
          }

          const airportData = {
            airport_iata_code: row.airport_iata_code,
            iso_country_code: row.iso_country_code
          };

          records.push(airportData);
        } catch (error) {
          errors.push({ row, error: error.message });
        }
      })
      .on('end', async () => {
        try {
          let insertedCount = 0;
          for (const record of records) {
            try {
              await Airport.create(record);
              insertedCount++;
            } catch (error) {
              errors.push({ record, error: error.message });
            }
          }

          resolve({
            recordsProcessed: records.length,
            recordsInserted: insertedCount,
            errors
          });
        } catch (error) {
          reject(error);
        }
      })
      .on('error', reject);
  });
}

function categorizeSpecialRequest(request) {
  if (request.toLowerCase().includes('wheelchair')) return 'Wheelchair';
  if (request.toLowerCase().includes('minor')) return 'Unaccompanied Minor';
  return 'Other';
}

module.exports = router;
