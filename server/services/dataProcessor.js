const Flight = require('../models/Flight');
const PNR = require('../models/PNR');
const PNRRemark = require('../models/PNRRemark');
const Bag = require('../models/Bag');
const Airport = require('../models/Airport');
const UploadedData = require('../models/UploadedData');
const ProcessingState = require('../models/ProcessingState');
const moment = require('moment');
const _ = require('lodash');

class DataProcessor {
  // Process all stored JSON data into individual collections
  static async processAllStoredData() {
    try {
      console.log('Starting data processing from UploadedData collection...');
      
      const uploadedData = await UploadedData.find({});
      let totalProcessed = 0;
      let totalErrors = 0;

      for (const data of uploadedData) {
        console.log(`Processing ${data.dataType} data: ${data.fileName}`);
        
        try {
          const result = await this.processDataByType(data);
          totalProcessed += result.processed;
          totalErrors += result.errors;
          console.log(`✓ Processed ${result.processed} records, ${result.errors} errors`);
        } catch (error) {
          console.error(`✗ Error processing ${data.fileName}:`, error.message);
          totalErrors++;
        }
      }

      console.log(`Data processing complete: ${totalProcessed} records processed, ${totalErrors} errors`);
      return { totalProcessed, totalErrors };
    } catch (error) {
      console.error('Error in processAllStoredData:', error);
      throw error;
    }
  }

  // Process specific data type
  static async processDataByType(uploadedData) {
    const { dataType, rawData, _id } = uploadedData;
    let processed = 0;
    let errors = 0;
    let errorDetails = [];

    console.log(`Processing ${dataType} data with ${rawData.length} records...`);

    // Load or initialize processing state to enable resume
    let state = await ProcessingState.findOne({ dataType });
    if (!state) {
      state = await ProcessingState.create({
        dataType,
        uploadedDataId: _id,
        lastIndex: 0,
        total: rawData.length,
        status: 'in_progress'
      });
    }

    const startIndex = Math.min(state.lastIndex || 0, rawData.length);
    if (startIndex > 0) {
      console.log(`Resuming ${dataType} at index ${startIndex}/${rawData.length}`);
    }

    const progressCallback = async (nextIndex) => {
      await ProcessingState.updateOne({ dataType }, {
        $set: {
          lastIndex: nextIndex,
          status: nextIndex >= rawData.length ? 'completed' : 'in_progress',
          updatedAt: new Date()
        }
      });
    };

    switch (dataType) {
      case 'flights':
        const flightResult = await this.processFlightData(rawData, startIndex, progressCallback);
        processed += flightResult.processed;
        errors += flightResult.errors;
        if (flightResult.errorDetails) {
          errorDetails = errorDetails.concat(flightResult.errorDetails);
        }
        break;
      
      case 'pnr':
        const pnrResult = await this.processPNRData(rawData, startIndex, progressCallback);
        processed += pnrResult.processed;
        errors += pnrResult.errors;
        if (pnrResult.errorDetails) {
          errorDetails = errorDetails.concat(pnrResult.errorDetails);
        }
        break;
      
      case 'pnr-remarks':
        const remarkResult = await this.processPNRRemarkData(rawData);
        processed += remarkResult.processed;
        errors += remarkResult.errors;
        if (remarkResult.errorDetails) {
          errorDetails = errorDetails.concat(remarkResult.errorDetails);
        }
        break;
      
      case 'bags':
        const bagResult = await this.processBagData(rawData);
        processed += bagResult.processed;
        errors += bagResult.errors;
        if (bagResult.errorDetails) {
          errorDetails = errorDetails.concat(bagResult.errorDetails);
        }
        break;
      
      case 'airports':
        const airportResult = await this.processAirportData(rawData);
        processed += airportResult.processed;
        errors += airportResult.errors;
        if (airportResult.errorDetails) {
          errorDetails = errorDetails.concat(airportResult.errorDetails);
        }
        break;
      
      default:
        console.warn(`Unknown data type: ${dataType}`);
    }

    // Log first few errors for debugging
    if (errorDetails.length > 0) {
      console.log(`First few errors for ${dataType}:`, errorDetails.slice(0, 3));
    }

    return { processed, errors, errorDetails };
  }

  // Process flight data with optimized batching
  static async processFlightData(rawData, startIndex = 0, onProgress) {
    let processed = 0;
    let errors = 0;
    const errorDetails = [];
    const batchSize = 2000; // Increased batch size for better performance

    console.log(`Processing ${rawData.length} flight records in batches of ${batchSize}...`);
    console.log('Sample record keys:', Object.keys(rawData[0] || {}));

    for (let batchStart = startIndex; batchStart < rawData.length; batchStart += batchSize) {
      const batchEnd = Math.min(batchStart + batchSize, rawData.length);
      const batch = rawData.slice(batchStart, batchEnd);
      
      console.log(`Processing batch ${Math.floor(batchStart/batchSize) + 1}: records ${batchStart + 1} to ${batchEnd}`);
      
      // Prepare batch data
      const batchData = [];
      const batchErrors = [];
      
      for (let i = 0; i < batch.length; i++) {
        const row = batch[i];
        const globalIndex = batchStart + i;
        try {
          // Clean field names (handle typos in CSV headers)
          const cleanRow = this.cleanFieldNames(row);
          
          // Check for required fields
          if (!cleanRow.company_id || !cleanRow.flight_number) {
            throw new Error(`Missing required fields: company_id=${cleanRow.company_id}, flight_number=${cleanRow.flight_number}`);
          }

          const flightData = {
            company_id: String(cleanRow.company_id),
            flight_number: String(cleanRow.flight_number),
            scheduled_departure_date_local: this.parseDate(cleanRow.scheduled_departure_date_local),
            scheduled_departure_station_code: String(cleanRow.scheduled_departure_station_code),
            scheduled_arrival_station_code: String(cleanRow.scheduled_arrival_station_code),
            scheduled_departure_datetime_local: this.parseDate(cleanRow.scheduled_departure_datetime_local),
            scheduled_arrival_datetime_local: this.parseDate(cleanRow.scheduled_arrival_datetime_local),
            actual_departure_datetime_local: cleanRow.actual_departure_datetime_local ? this.parseDate(cleanRow.actual_departure_datetime_local) : null,
            actual_arrival_datetime_local: cleanRow.actual_arrival_datetime_local ? this.parseDate(cleanRow.actual_arrival_datetime_local) : null,
            total_seats: this.parseInt(cleanRow.total_seats),
            fleet_type: String(cleanRow.fleet_type),
            carrier: String(cleanRow.carrier),
            scheduled_ground_time_minutes: this.parseInt(cleanRow.scheduled_ground_time_minutes),
            actual_ground_time_minutes: cleanRow.actual_ground_time_minutes ? this.parseInt(cleanRow.actual_ground_time_minutes) : null,
            minimum_turn_minutes: this.parseInt(cleanRow.minimum_turn_minutes)
          };

          // Calculate derived fields
          if (flightData.actual_departure_datetime_local && flightData.scheduled_departure_datetime_local) {
            flightData.departure_delay_minutes = moment(flightData.actual_departure_datetime_local)
              .diff(moment(flightData.scheduled_departure_datetime_local), 'minutes');
          }

          if (flightData.scheduled_ground_time_minutes && flightData.minimum_turn_minutes) {
            flightData.ground_time_ratio = flightData.scheduled_ground_time_minutes / flightData.minimum_turn_minutes;
          }

          batchData.push(flightData);
        } catch (error) {
          console.error(`Error processing flight row ${globalIndex}:`, error.message);
          batchErrors.push({ row: globalIndex, error: error.message, data: row });
        }
      }

      // Bulk insert the batch
      if (batchData.length > 0) {
        try {
          await Flight.insertMany(batchData, { ordered: false }); // ordered: false for better performance
          processed += batchData.length;
        } catch (error) {
          console.error(`Batch insert error:`, error.message);
          // If bulk insert fails, try individual inserts
          for (const flightData of batchData) {
            try {
              await Flight.create(flightData);
              processed++;
            } catch (individualError) {
              errors++;
              errorDetails.push({ row: 'batch', error: individualError.message, data: flightData });
            }
          }
        }
      }

      errors += batchErrors.length;
      errorDetails.push(...batchErrors);
      
      if (typeof onProgress === 'function') {
        await onProgress(batchEnd);
      }
      console.log(`Batch complete: ${processed} processed, ${errors} errors so far`);
    }

    console.log(`Flight processing complete: ${processed} processed, ${errors} errors`);
    if (errorDetails.length > 0) {
      console.log('First few errors:', errorDetails.slice(0, 3));
    }

    return { processed, errors, errorDetails };
  }

  // Process PNR data with optimized batching
  static async processPNRData(rawData, startIndex = 0, onProgress) {
    let processed = 0;
    let errors = 0;
    const errorDetails = [];
    const batchSize = 2000; // Increased batch size for better performance

    console.log(`Processing ${rawData.length} PNR records in batches of ${batchSize}...`);

    for (let batchStart = startIndex; batchStart < rawData.length; batchStart += batchSize) {
      const batchEnd = Math.min(batchStart + batchSize, rawData.length);
      const batch = rawData.slice(batchStart, batchEnd);
      
      console.log(`Processing batch ${Math.floor(batchStart/batchSize) + 1}: records ${batchStart + 1} to ${batchEnd}`);
      
      // Prepare batch data
      const batchData = [];
      const batchErrors = [];
      
      for (let i = 0; i < batch.length; i++) {
        const row = batch[i];
        const globalIndex = batchStart + i;
        try {
          // Clean field names (handle typos in CSV headers)
          const cleanRow = this.cleanFieldNames(row);
          
          // Check for required fields
          if (!cleanRow.record_locator || !cleanRow.company_id || !cleanRow.flight_number) {
            throw new Error(`Missing required fields: record_locator=${cleanRow.record_locator}, company_id=${cleanRow.company_id}, flight_number=${cleanRow.flight_number}`);
          }

          const pnrData = {
            company_id: String(cleanRow.company_id),
            flight_number: String(cleanRow.flight_number),
            scheduled_departure_date_local: this.parseDate(cleanRow.scheduled_departure_date_local),
            scheduled_departure_station_code: String(cleanRow.scheduled_departure_station_code),
            scheduled_arrival_station_code: String(cleanRow.scheduled_arrival_station_code),
            record_locator: String(cleanRow.record_locator),
            pnr_creation_date: this.parseDate(cleanRow.pnr_creation_date),
            total_pax: this.parseInt(cleanRow.total_pax),
            is_child: String(cleanRow.is_child),
            basic_economy_ind: this.parseInt(cleanRow.basic_economy_ind),
            is_stroller_user: String(cleanRow.is_stroller_user),
            lap_child_count: this.parseInt(cleanRow.lap_child_count)
          };

          batchData.push(pnrData);
        } catch (error) {
          console.error(`Error processing PNR row ${globalIndex}:`, error.message);
          batchErrors.push({ row: globalIndex, error: error.message, data: row });
        }
      }

      // Bulk insert the batch
      if (batchData.length > 0) {
        try {
          await PNR.insertMany(batchData, { ordered: false }); // ordered: false for better performance
          processed += batchData.length;
        } catch (error) {
          console.error(`Batch insert error:`, error.message);
          // If bulk insert fails, try individual inserts
          for (const pnrData of batchData) {
            try {
              await PNR.create(pnrData);
              processed++;
            } catch (individualError) {
              errors++;
              errorDetails.push({ row: 'batch', error: individualError.message, data: pnrData });
            }
          }
        }
      }

      errors += batchErrors.length;
      errorDetails.push(...batchErrors);
      
      if (typeof onProgress === 'function') {
        await onProgress(batchEnd);
      }
      console.log(`Batch complete: ${processed} processed, ${errors} errors so far`);
    }

    console.log(`PNR processing complete: ${processed} processed, ${errors} errors`);
    return { processed, errors, errorDetails };
  }

  // Process PNR remark data
  static async processPNRRemarkData(rawData) {
    let processed = 0;
    let errors = 0;
    const errorDetails = [];

    console.log(`Processing ${rawData.length} PNR remark records...`);

    for (let i = 0; i < rawData.length; i++) {
      const row = rawData[i];
      try {
        // Clean field names (handle typos in CSV headers)
        const cleanRow = this.cleanFieldNames(row);
        
        // Check for required fields
        if (!cleanRow.record_locator || !cleanRow.special_service_request) {
          throw new Error(`Missing required fields: record_locator=${cleanRow.record_locator}, special_service_request=${cleanRow.special_service_request}`);
        }

        const remarkData = {
          record_locator: String(cleanRow.record_locator),
          pnr_creation_date: this.parseDate(cleanRow.pnr_creation_date),
          flight_number: String(cleanRow.flight_number),
          special_service_request: String(cleanRow.special_service_request)
        };

        await PNRRemark.create(remarkData);
        processed++;
      } catch (error) {
        console.error(`Error processing PNR remark row ${i}:`, error.message);
        errorDetails.push({ row: i, error: error.message, data: row });
        errors++;
      }
    }

    console.log(`PNR remark processing complete: ${processed} processed, ${errors} errors`);
    return { processed, errors, errorDetails };
  }

  // Process bag data
  static async processBagData(rawData) {
    let processed = 0;
    let errors = 0;
    const errorDetails = [];

    console.log(`Processing ${rawData.length} bag records...`);

    for (let i = 0; i < rawData.length; i++) {
      const row = rawData[i];
      try {
        // Clean field names (handle typos in CSV headers)
        const cleanRow = this.cleanFieldNames(row);
        
        // Check for required fields
        if (!cleanRow.bag_tag_unique_number || !cleanRow.company_id || !cleanRow.flight_number) {
          throw new Error(`Missing required fields: bag_tag_unique_number=${cleanRow.bag_tag_unique_number}, company_id=${cleanRow.company_id}, flight_number=${cleanRow.flight_number}`);
        }

        const bagData = {
          company_id: String(cleanRow.company_id),
          flight_number: String(cleanRow.flight_number),
          scheduled_departure_date_local: this.parseDate(cleanRow.scheduled_departure_date_local),
          scheduled_departure_station_code: String(cleanRow.scheduled_departure_station_code),
          scheduled_arrival_station_code: String(cleanRow.scheduled_arrival_station_code),
          bag_tag_unique_number: String(cleanRow.bag_tag_unique_number),
          bag_tag_issue_date: this.parseDate(cleanRow.bag_tag_issue_date),
          bag_type: String(cleanRow.bag_type)
        };

        await Bag.create(bagData);
        processed++;
      } catch (error) {
        console.error(`Error processing bag row ${i}:`, error.message);
        errorDetails.push({ row: i, error: error.message, data: row });
        errors++;
      }
    }

    console.log(`Bag processing complete: ${processed} processed, ${errors} errors`);
    return { processed, errors, errorDetails };
  }

  // Process airport data
  static async processAirportData(rawData) {
    let processed = 0;
    let errors = 0;
    const errorDetails = [];

    console.log(`Processing ${rawData.length} airport records...`);

    for (let i = 0; i < rawData.length; i++) {
      const row = rawData[i];
      try {
        // Clean field names (handle typos in CSV headers)
        const cleanRow = this.cleanFieldNames(row);
        
        // Check for required fields
        if (!cleanRow.airport_iata_code || !cleanRow.iso_country_code) {
          throw new Error(`Missing required fields: airport_iata_code=${cleanRow.airport_iata_code}, iso_country_code=${cleanRow.iso_country_code}`);
        }

        const airportData = {
          airport_iata_code: String(cleanRow.airport_iata_code),
          iso_country_code: String(cleanRow.iso_country_code)
        };

        await Airport.create(airportData);
        processed++;
      } catch (error) {
        console.error(`Error processing airport row ${i}:`, error.message);
        errorDetails.push({ row: i, error: error.message, data: row });
        errors++;
      }
    }

    console.log(`Airport processing complete: ${processed} processed, ${errors} errors`);
    return { processed, errors, errorDetails };
  }

  // Clean field names (remove BOM and special characters, fix typos)
  static cleanFieldNames(row) {
    const cleanRow = {};
    Object.keys(row).forEach(key => {
      // Remove BOM and special characters
      let cleanKey = key.replace(/^\?/, '').replace(/^\uFEFF/, '').trim();
      
      // Fix specific typos found in CSV files
      const typoMap = {
        'companyy_id': 'company_id',
        'fflight_number': 'flight_number',
        'scheduled_departurre_date_local': 'scheduled_departure_date_local',
        'pnr_creatiion_date': 'pnr_creation_date',
        'record_loccator': 'record_locator'
      };
      
      if (typoMap[cleanKey]) {
        cleanKey = typoMap[cleanKey];
      }
      
      cleanRow[cleanKey] = row[key];
    });
    return cleanRow;
  }

  // Parse integer with fallback
  static parseInt(value) {
    if (value === null || value === undefined || value === '') return 0;
    const parsed = parseInt(value);
    return isNaN(parsed) ? 0 : parsed;
  }

  // Parse float with fallback
  static parseFloat(value) {
    if (value === null || value === undefined || value === '') return 0;
    const parsed = parseFloat(value);
    return isNaN(parsed) ? 0 : parsed;
  }

  // Parse date with fallback
  static parseDate(dateString) {
    if (!dateString) return null;
    
    // If it's already a Date object, return it
    if (dateString instanceof Date) {
      return dateString;
    }
    
    // Try moment parsing first
    const parsed = moment(dateString);
    if (parsed.isValid()) {
      return parsed.toDate();
    }
    
    // Try different date formats
    const formats = [
      'YYYY-MM-DD',
      'YYYY-MM-DDTHH:mm:ss',
      'YYYY-MM-DDTHH:mm:ss.SSSZ',
      'MM/DD/YYYY',
      'DD/MM/YYYY',
      'YYYY-MM-DD HH:mm:ss'
    ];
    
    for (const format of formats) {
      const parsedFormat = moment(dateString, format);
      if (parsedFormat.isValid()) {
        return parsedFormat.toDate();
      }
    }
    
    // Fallback to native Date
    const fallback = new Date(dateString);
    if (!isNaN(fallback.getTime())) {
      return fallback;
    }
    
    console.warn(`Could not parse date: ${dateString}`);
    return null;
  }

  // Clear all processed data (for testing)
  static async clearAllProcessedData() {
    try {
      await Promise.all([
        Flight.deleteMany({}),
        PNR.deleteMany({}),
        PNRRemark.deleteMany({}),
        Bag.deleteMany({}),
        Airport.deleteMany({})
      ]);
      console.log('All processed data cleared');
    } catch (error) {
      console.error('Error clearing processed data:', error);
      throw error;
    }
  }

  // Get processing status
  static async getProcessingStatus() {
    try {
      const counts = await Promise.all([
        Flight.countDocuments(),
        PNR.countDocuments(),
        PNRRemark.countDocuments(),
        Bag.countDocuments(),
        Airport.countDocuments(),
        UploadedData.countDocuments()
      ]);

      return {
        flights: counts[0],
        pnr: counts[1],
        pnrRemarks: counts[2],
        bags: counts[3],
        airports: counts[4],
        uploadedData: counts[5]
      };
    } catch (error) {
      console.error('Error getting processing status:', error);
      throw error;
    }
  }
}

module.exports = DataProcessor;
