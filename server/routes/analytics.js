const express = require('express');
const router = express.Router();
const Flight = require('../models/Flight');
const PNR = require('../models/PNR');
const PNRRemark = require('../models/PNRRemark');
const Bag = require('../models/Bag');
const moment = require('moment');
const _ = require('lodash');

// Get EDA insights
router.get('/eda', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    let dateFilter = {};
    if (startDate && endDate) {
      dateFilter = {
        scheduled_departure_date_local: {
          $gte: moment(startDate).startOf('day').toDate(),
          $lt: moment(endDate).endOf('day').toDate()
        }
      };
    }

    // 1. Average delay and percentage of delayed flights
    const delayStats = await Flight.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: null,
          averageDelay: { $avg: '$departure_delay_minutes' },
          totalFlights: { $sum: 1 },
          delayedFlights: {
            $sum: { $cond: [{ $gt: ['$departure_delay_minutes', 0] }, 1, 0] }
          }
        }
      }
    ]);

    // 2. Ground time analysis
    const groundTimeStats = await Flight.aggregate([
      { $match: dateFilter },
      {
        $addFields: {
          groundTimeRatio: {
            $cond: [
              { $and: [ { $ifNull: ['$minimum_turn_minutes', false] }, { $gt: ['$minimum_turn_minutes', 0] }, { $ifNull: ['$scheduled_ground_time_minutes', false] } ] },
              { $divide: ['$scheduled_ground_time_minutes', '$minimum_turn_minutes'] },
              null
            ]
          }
        }
      },
      {
        $group: {
          _id: null,
          avgGroundTimeRatio: { $avg: '$groundTimeRatio' },
          flightsBelowMinTurn: {
            $sum: { $cond: [{ $and: [ { $ne: ['$groundTimeRatio', null] }, { $lte: ['$groundTimeRatio', 1.0] } ] }, 1, 0] }
          },
          flightsCloseToMinTurn: {
            $sum: { $cond: [{ $and: [ { $ne: ['$groundTimeRatio', null] }, { $gt: ['$groundTimeRatio', 1.0] }, { $lte: ['$groundTimeRatio', 1.2] } ] }, 1, 0] }
          }
        }
      }
    ]);

    // 3. Bag analysis
    const bagStats = await Bag.aggregate([
      {
        $lookup: {
          from: 'flights',
          localField: 'flight_number',
          foreignField: 'flight_number',
          as: 'flight'
        }
      },
      {
        $unwind: '$flight'
      },
      {
        $match: {
          'flight.scheduled_departure_date_local': dateFilter.scheduled_departure_date_local || { $exists: true }
        }
      },
      {
        $group: {
          _id: '$flight_number',
          totalBags: { $sum: 1 },
          checkedBags: {
            $sum: { $cond: [{ $eq: ['$bag_type', 'Checked'] }, 1, 0] }
          },
          transferBags: {
            $sum: { $cond: [{ $eq: ['$bag_type', 'Transfer'] }, 1, 0] }
          }
        }
      },
      {
        $group: {
          _id: null,
          avgTransferRatio: {
            $avg: {
              $cond: [
                { $gt: ['$totalBags', 0] },
                { $divide: ['$transferBags', '$totalBags'] },
                0
              ]
            }
          },
          avgBagsPerFlight: { $avg: '$totalBags' }
        }
      }
    ]);

    // 4. Passenger load analysis
    const passengerStats = await Flight.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: null,
          avgLoadFactor: { $avg: { $ifNull: ['$load_factor', 0] } },
          avgPassengers: { $avg: { $ifNull: ['$total_passengers', 0] } },
          highLoadFlights: {
            $sum: { $cond: [{ $gte: [ { $ifNull: ['$load_factor', 0] }, 0.9] }, 1, 0] }
          }
        }
      }
    ]);

    // 5. Special service requests analysis
    const specialServiceStats = await PNRRemark.aggregate([
      {
        $lookup: {
          from: 'flights',
          localField: 'flight_number',
          foreignField: 'flight_number',
          as: 'flight'
        }
      },
      {
        $unwind: '$flight'
      },
      {
        $match: {
          'flight.scheduled_departure_date_local': dateFilter.scheduled_departure_date_local || { $exists: true }
        }
      },
      {
        $group: {
          _id: '$flight_number',
          specialRequests: { $sum: 1 },
          wheelchairRequests: {
            $sum: { $cond: [{ $eq: ['$special_service_request', 'Airport Wheelchair'] }, 1, 0] }
          },
          unaccompaniedMinors: {
            $sum: { $cond: [{ $eq: ['$special_service_request', 'Unaccompanied Minor'] }, 1, 0] }
          }
        }
      },
      {
        $group: {
          _id: null,
          avgSpecialRequestsPerFlight: { $avg: { $ifNull: ['$specialRequests', 0] } },
          totalWheelchairRequests: { $sum: '$wheelchairRequests' },
          totalUnaccompaniedMinors: { $sum: '$unaccompaniedMinors' }
        }
      }
    ]);

    // 6. Correlation analysis between load and delay
    const correlationData = await Flight.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: null,
          correlation: {
            $avg: {
              $multiply: [ { $ifNull: ['$load_factor', 0] }, { $ifNull: ['$departure_delay_minutes', 0] } ]
            }
          },
          avgLoad: { $avg: { $ifNull: ['$load_factor', 0] } },
          avgDelay: { $avg: { $ifNull: ['$departure_delay_minutes', 0] } }
        }
      }
    ]);

    res.json({
      delayAnalysis: delayStats[0] || {},
      groundTimeAnalysis: groundTimeStats[0] || {},
      bagAnalysis: bagStats[0] || {},
      passengerAnalysis: passengerStats[0] || {},
      specialServiceAnalysis: specialServiceStats[0] || {},
      correlationAnalysis: correlationData[0] || {}
    });

  } catch (error) {
    console.error('Error fetching EDA data:', error);
    res.status(500).json({ error: 'Failed to fetch EDA data' });
  }
});

// Get destination difficulty analysis
router.get('/destinations', async (req, res) => {
  try {
    const { startDate, endDate, limit = 20 } = req.query;
    
    let dateFilter = {};
    if (startDate && endDate) {
      dateFilter = {
        scheduled_departure_date_local: {
          $gte: moment(startDate).startOf('day').toDate(),
          $lt: moment(endDate).endOf('day').toDate()
        }
      };
    }

    const destinationStats = await Flight.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: '$scheduled_arrival_station_code',
          totalFlights: { $sum: 1 },
          avgDifficultyScore: { $avg: '$difficulty_score' },
          avgDelay: { $avg: '$departure_delay_minutes' },
          avgLoadFactor: { $avg: '$load_factor' },
          difficultFlights: {
            $sum: { $cond: [{ $eq: ['$difficulty_category', 'Difficult'] }, 1, 0] }
          },
          avgGroundTimeRatio: {
            $avg: { $divide: ['$scheduled_ground_time_minutes', '$minimum_turn_minutes'] }
          }
        }
      },
      {
        $addFields: {
          difficultyRate: {
            $divide: ['$difficultFlights', '$totalFlights']
          }
        }
      },
      {
        $sort: { avgDifficultyScore: -1 }
      },
      {
        $limit: parseInt(limit)
      }
    ]);

    res.json(destinationStats);

  } catch (error) {
    console.error('Error fetching destination analysis:', error);
    res.status(500).json({ error: 'Failed to fetch destination analysis' });
  }
});

// Get operational insights and recommendations
router.get('/insights', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    let dateFilter = {};
    if (startDate && endDate) {
      dateFilter = {
        scheduled_departure_date_local: {
          $gte: moment(startDate).startOf('day').toDate(),
          $lt: moment(endDate).endOf('day').toDate()
        }
      };
    }

    // Get top difficult destinations
    const difficultDestinations = await Flight.aggregate([
      { $match: { ...dateFilter, difficulty_category: 'Difficult' } },
      {
        $group: {
          _id: '$scheduled_arrival_station_code',
          count: { $sum: 1 },
          avgScore: { $avg: '$difficulty_score' },
          avgDelay: { $avg: '$departure_delay_minutes' }
        }
      },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    // Get common difficulty drivers
    const difficultyDrivers = await Flight.aggregate([
      { $match: { ...dateFilter, difficulty_category: 'Difficult' } },
      {
        $group: {
          _id: null,
          avgDelay: { $avg: '$departure_delay_minutes' },
          avgLoadFactor: { $avg: '$load_factor' },
          avgGroundTimeRatio: {
            $avg: { $divide: ['$scheduled_ground_time_minutes', '$minimum_turn_minutes'] }
          },
          avgSpecialRequests: { $avg: '$special_service_requests' },
          avgBags: { $avg: '$total_bags' }
        }
      }
    ]);

    // Get time-based patterns
    const timePatterns = await Flight.aggregate([
      { $match: dateFilter },
      {
        $addFields: {
          hour: { $hour: '$scheduled_departure_datetime_local' }
        }
      },
      {
        $group: {
          _id: '$hour',
          avgDifficultyScore: { $avg: '$difficulty_score' },
          flightCount: { $sum: 1 },
          difficultCount: {
            $sum: { $cond: [{ $eq: ['$difficulty_category', 'Difficult'] }, 1, 0] }
          }
        }
      },
      {
        $addFields: {
          difficultyRate: { $divide: ['$difficultCount', '$flightCount'] }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Generate recommendations
    const recommendations = generateRecommendations(difficultDestinations, difficultyDrivers, timePatterns);

    res.json({
      difficultDestinations,
      difficultyDrivers: difficultyDrivers[0] || {},
      timePatterns,
      recommendations
    });

  } catch (error) {
    console.error('Error fetching insights:', error);
    res.status(500).json({ error: 'Failed to fetch insights' });
  }
});

// Get difficulty score trends over time
router.get('/trends', async (req, res) => {
  try {
    const { startDate, endDate, groupBy = 'day' } = req.query;
    
    let dateFilter = {};
    if (startDate && endDate) {
      dateFilter = {
        scheduled_departure_date_local: {
          $gte: moment(startDate).startOf('day').toDate(),
          $lt: moment(endDate).endOf('day').toDate()
        }
      };
    }

    let groupFormat;
    switch (groupBy) {
      case 'hour':
        groupFormat = {
          year: { $year: '$scheduled_departure_datetime_local' },
          month: { $month: '$scheduled_departure_datetime_local' },
          day: { $dayOfMonth: '$scheduled_departure_datetime_local' },
          hour: { $hour: '$scheduled_departure_datetime_local' }
        };
        break;
      case 'day':
      default:
        groupFormat = {
          year: { $year: '$scheduled_departure_date_local' },
          month: { $month: '$scheduled_departure_date_local' },
          day: { $dayOfMonth: '$scheduled_departure_date_local' }
        };
        break;
    }

    const trends = await Flight.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: groupFormat,
          avgDifficultyScore: { $avg: '$difficulty_score' },
          totalFlights: { $sum: 1 },
          difficultFlights: {
            $sum: { $cond: [{ $eq: ['$difficulty_category', 'Difficult'] }, 1, 0] }
          },
          avgDelay: { $avg: '$departure_delay_minutes' }
        }
      },
      {
        $addFields: {
          difficultyRate: { $divide: ['$difficultFlights', '$totalFlights'] },
          date: {
            $dateFromParts: {
              year: '$_id.year',
              month: '$_id.month',
              day: '$_id.day',
              ...(groupBy === 'hour' && { hour: '$_id.hour' })
            }
          }
        }
      },
      { $sort: { date: 1 } }
    ]);

    res.json(trends);

  } catch (error) {
    console.error('Error fetching trends:', error);
    res.status(500).json({ error: 'Failed to fetch trends' });
  }
});

function generateRecommendations(difficultDestinations, difficultyDrivers, timePatterns) {
  const recommendations = [];

  // Destination-based recommendations
  if (difficultDestinations.length > 0) {
    recommendations.push({
      category: 'Destination Management',
      priority: 'High',
      title: 'Focus on High-Difficulty Destinations',
      description: `Top difficult destinations: ${difficultDestinations.slice(0, 3).map(d => d._id).join(', ')}`,
      actions: [
        'Increase ground crew allocation for these destinations',
        'Implement dedicated gate assignments',
        'Pre-position equipment and resources'
      ]
    });
  }

  // Time-based recommendations
  const peakHours = timePatterns
    .filter(p => p.difficultyRate > 0.3)
    .sort((a, b) => b.difficultyRate - a.difficultyRate)
    .slice(0, 3);

  if (peakHours.length > 0) {
    recommendations.push({
      category: 'Resource Planning',
      priority: 'High',
      title: 'Peak Hour Resource Allocation',
      description: `High difficulty rates during hours: ${peakHours.map(h => h._id).join(', ')}`,
      actions: [
        'Increase staffing during peak difficulty hours',
        'Implement staggered break schedules',
        'Pre-allocate additional ground equipment'
      ]
    });
  }

  // Ground time recommendations
  if (difficultyDrivers[0]?.avgGroundTimeRatio < 1.2) {
    recommendations.push({
      category: 'Ground Operations',
      priority: 'Medium',
      title: 'Ground Time Optimization',
      description: 'Average ground time ratio is below optimal levels',
      actions: [
        'Review minimum turn time requirements',
        'Optimize gate assignments for better ground time',
        'Implement parallel boarding processes'
      ]
    });
  }

  // Load factor recommendations
  if (difficultyDrivers[0]?.avgLoadFactor > 0.9) {
    recommendations.push({
      category: 'Passenger Management',
      priority: 'Medium',
      title: 'High Load Factor Management',
      description: 'High passenger loads contributing to difficulty',
      actions: [
        'Implement priority boarding for special services',
        'Increase gate agent staffing for high-load flights',
        'Pre-allocate overhead bin space management'
      ]
    });
  }

  return recommendations;
}

module.exports = router;
