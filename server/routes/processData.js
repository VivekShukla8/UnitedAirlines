const express = require('express');
const router = express.Router();
const DataProcessor = require('../services/dataProcessor');

// Process all stored JSON data into individual collections
router.post('/process-all', async (req, res) => {
  try {
    console.log('Starting data processing in background...');
    // Kick off processing without holding the HTTP connection
    setTimeout(async () => {
      try {
        await DataProcessor.processAllStoredData();
      } catch (e) {
        console.error('Background processing error:', e);
      }
    }, 10);

    res.json({
      success: true,
      message: 'Processing started in background'
    });
  } catch (error) {
    console.error('Error starting processing:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to start processing',
      details: error.message
    });
  }
});

// Process specific data type with limit (for testing)
router.post('/process/:dataType/limit/:limit', async (req, res) => {
  try {
    const { dataType, limit } = req.params;
    const limitNum = parseInt(limit);
    console.log(`Processing ${dataType} data with limit of ${limitNum} records...`);

    const UploadedData = require('../models/UploadedData');
    const data = await UploadedData.findOne({ dataType });

    if (!data) {
      return res.status(404).json({
        success: false,
        error: `No ${dataType} data found`
      });
    }

    // Limit the data
    const limitedData = {
      ...data,
      rawData: data.rawData.slice(0, limitNum)
    };

    const result = await DataProcessor.processDataByType(limitedData);

    res.json({
      success: true,
      message: `${dataType} data processing completed (limited to ${limitNum} records)`,
      totalProcessed: result.processed,
      totalErrors: result.errors,
      errorDetails: result.errorDetails?.slice(0, 5) // First 5 errors for debugging
    });
  } catch (error) {
    console.error(`Error processing ${req.params.dataType} data:`, error);
    res.status(500).json({
      success: false,
      error: `Failed to process ${req.params.dataType} data`,
      details: error.message
    });
  }
});

// Process specific data type
router.post('/process/:dataType', async (req, res) => {
  try {
    const { dataType } = req.params;
    console.log(`Processing ${dataType} data...`);
    
    const UploadedData = require('../models/UploadedData');
    const data = await UploadedData.findOne({ dataType });
    
    if (!data) {
      return res.status(404).json({
        success: false,
        error: `No ${dataType} data found`
      });
    }
    
    const result = await DataProcessor.processDataByType(data);
    
    res.json({
      success: true,
      message: `${dataType} data processing completed`,
      totalProcessed: result.processed,
      totalErrors: result.errors,
      errorDetails: result.errorDetails?.slice(0, 5) // First 5 errors for debugging
    });
  } catch (error) {
    console.error(`Error processing ${req.params.dataType} data:`, error);
    res.status(500).json({
      success: false,
      error: `Failed to process ${req.params.dataType} data`,
      details: error.message
    });
  }
});

// Get processing status
router.get('/status', async (req, res) => {
  try {
    const status = await DataProcessor.getProcessingStatus();
    res.json({
      success: true,
      status
    });
  } catch (error) {
    console.error('Error getting processing status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get processing status',
      details: error.message
    });
  }
});

// Debug route to see stored data structure
router.get('/debug-data', async (req, res) => {
  try {
    const UploadedData = require('../models/UploadedData');
    const data = await UploadedData.find({}).limit(3);
    
    if (data.length > 0) {
      const debugInfo = data.map(item => ({
        dataType: item.dataType,
        fileName: item.fileName,
        recordCount: item.recordCount,
        firstRecord: item.rawData[0],
        allKeys: Object.keys(item.rawData[0] || {}),
        sampleValues: Object.keys(item.rawData[0] || {}).reduce((acc, key) => {
          acc[key] = {
            value: item.rawData[0][key],
            type: typeof item.rawData[0][key]
          };
          return acc;
        }, {})
      }));
      
      res.json({
        success: true,
        debugInfo
      });
    } else {
      res.json({
        success: true,
        message: 'No stored data found'
      });
    }
  } catch (error) {
    console.error('Error getting debug data:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get debug data',
      details: error.message
    });
  }
});

// Clear all processed data
router.delete('/clear-all', async (req, res) => {
  try {
    await DataProcessor.clearAllProcessedData();
    res.json({
      success: true,
      message: 'All processed data cleared successfully'
    });
  } catch (error) {
    console.error('Error clearing processed data:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to clear processed data',
      details: error.message
    });
  }
});

module.exports = router;
