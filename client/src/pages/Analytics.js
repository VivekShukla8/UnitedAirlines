import React, { useState, useEffect } from 'react';
import { 
  Card, 
  Row, 
  Col, 
  Typography, 
  DatePicker, 
  Select, 
  Table, 
  Tag, 
  Statistic,
  Spin,
  Alert,
  List,
  Progress
} from 'antd';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import axios from 'axios';
import moment from 'moment';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

const Analytics = () => {
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState([
    moment('2024-01-15'),
    moment('2024-01-20')
  ]);
  const [edaData, setEdaData] = useState({});
  const [destinations, setDestinations] = useState([]);
  const [insights, setInsights] = useState({});
  const [trends, setTrends] = useState([]);

  useEffect(() => {
    fetchAnalyticsData();
  }, [dateRange]);

  const fetchAnalyticsData = async () => {
    try {
      setLoading(true);
      const [edaResponse, destinationsResponse, insightsResponse, trendsResponse] = await Promise.all([
        axios.get(`/api/analytics/eda?startDate=${dateRange[0].format('YYYY-MM-DD')}&endDate=${dateRange[1].format('YYYY-MM-DD')}`),
        axios.get(`/api/analytics/destinations?startDate=${dateRange[0].format('YYYY-MM-DD')}&endDate=${dateRange[1].format('YYYY-MM-DD')}`),
        axios.get(`/api/analytics/insights?startDate=${dateRange[0].format('YYYY-MM-DD')}&endDate=${dateRange[1].format('YYYY-MM-DD')}`),
        axios.get(`/api/analytics/trends?startDate=${dateRange[0].format('YYYY-MM-DD')}&endDate=${dateRange[1].format('YYYY-MM-DD')}`)
      ]);

      setEdaData(edaResponse.data);
      setDestinations(destinationsResponse.data);
      setInsights(insightsResponse.data);
      setTrends(trendsResponse.data);
    } catch (error) {
      console.error('Error fetching analytics data:', error);
    } finally {
      setLoading(false);
    }
  };

  const destinationColumns = [
    {
      title: 'Destination',
      dataIndex: '_id',
      key: 'destination',
      render: (text) => <Tag color="blue">{text}</Tag>,
    },
    {
      title: 'Total Flights',
      dataIndex: 'totalFlights',
      key: 'totalFlights',
      sorter: (a, b) => a.totalFlights - b.totalFlights,
    },
    {
      title: 'Avg Difficulty Score',
      dataIndex: 'avgDifficultyScore',
      key: 'avgDifficultyScore',
      render: (score) => (
        <span style={{ 
          color: score > 70 ? '#ff4d4f' : score > 40 ? '#faad14' : '#52c41a',
          fontWeight: 'bold'
        }}>
          {score?.toFixed(1) || 'N/A'}
        </span>
      ),
      sorter: (a, b) => a.avgDifficultyScore - b.avgDifficultyScore,
    },
    {
      title: 'Avg Delay (min)',
      dataIndex: 'avgDelay',
      key: 'avgDelay',
      render: (delay) => (
        <span style={{ 
          color: delay > 30 ? '#ff4d4f' : delay > 15 ? '#faad14' : '#52c41a'
        }}>
          {delay?.toFixed(1) || 'N/A'}
        </span>
      ),
      sorter: (a, b) => a.avgDelay - b.avgDelay,
    },
    {
      title: 'Difficulty Rate',
      dataIndex: 'difficultyRate',
      key: 'difficultyRate',
      render: (rate) => (
        <Progress 
          percent={(rate * 100).toFixed(1)} 
          size="small"
          strokeColor={rate > 0.3 ? '#ff4d4f' : rate > 0.2 ? '#faad14' : '#52c41a'}
        />
      ),
      sorter: (a, b) => a.difficultyRate - b.difficultyRate,
    },
    {
      title: 'Avg Load Factor',
      dataIndex: 'avgLoadFactor',
      key: 'avgLoadFactor',
      render: (load) => (
        <span style={{ 
          color: load > 0.9 ? '#ff4d4f' : load > 0.8 ? '#faad14' : '#52c41a'
        }}>
          {((load || 0) * 100).toFixed(1)}%
        </span>
      ),
      sorter: (a, b) => a.avgLoadFactor - b.avgLoadFactor,
    },
  ];

  const timePatternData = insights.timePatterns?.map(item => ({
    hour: `${item._id}:00`,
    difficultyRate: (item.difficultyRate * 100).toFixed(1),
    avgScore: item.avgDifficultyScore?.toFixed(1),
    flightCount: item.flightCount
  })) || [];

  if (loading) {
    return (
      <div className="loading-container">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <Title level={2}>Analytics & Insights</Title>
        <RangePicker
          value={dateRange}
          onChange={(dates) => setDateRange(dates)}
          style={{ width: '300px' }}
        />
      </div>

      {/* EDA Summary */}
      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="Average Delay"
              value={edaData.delayAnalysis?.averageDelay || 0}
              suffix="min"
              valueStyle={{ color: '#ff4d4f' }}
            />
            <div style={{ marginTop: '8px', fontSize: '12px', color: '#666' }}>
              {edaData.delayAnalysis?.delayedFlights || 0} of {edaData.delayAnalysis?.totalFlights || 0} flights delayed
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="Ground Time Ratio"
              value={edaData.groundTimeAnalysis?.avgGroundTimeRatio || 0}
              precision={2}
              valueStyle={{ color: '#faad14' }}
            />
            <div style={{ marginTop: '8px', fontSize: '12px', color: '#666' }}>
              {edaData.groundTimeAnalysis?.flightsBelowMinTurn || 0} below minimum turn
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="Transfer Bag Ratio"
              value={edaData.bagAnalysis?.avgTransferRatio || 0}
              suffix="%"
              precision={1}
              valueStyle={{ color: '#52c41a' }}
              formatter={(value) => ((value || 0) * 100).toFixed(1)}
            />
            <div style={{ marginTop: '8px', fontSize: '12px', color: '#666' }}>
              {edaData.bagAnalysis?.avgBagsPerFlight?.toFixed(1) || 0} bags per flight
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="Special Requests"
              value={edaData.specialServiceAnalysis?.avgSpecialRequestsPerFlight || 0}
              precision={1}
              valueStyle={{ color: '#1890ff' }}
            />
            <div style={{ marginTop: '8px', fontSize: '12px', color: '#666' }}>
              {edaData.specialServiceAnalysis?.totalWheelchairRequests || 0} wheelchairs
            </div>
          </Card>
        </Col>
      </Row>

      {/* Charts */}
      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} lg={12}>
          <Card title="Difficulty Trends Over Time" className="chart-container">
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={trends}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="date" 
                  tickFormatter={(value) => moment(value).format('MM/DD')}
                />
                <YAxis />
                <Tooltip 
                  labelFormatter={(value) => moment(value).format('MMM DD, YYYY')}
                />
                <Line 
                  type="monotone" 
                  dataKey="avgDifficultyScore" 
                  stroke="#1f4e79" 
                  strokeWidth={2}
                  name="Avg Difficulty Score"
                />
                <Line 
                  type="monotone" 
                  dataKey="difficultyRate" 
                  stroke="#ff4d4f" 
                  strokeWidth={2}
                  name="Difficulty Rate"
                />
              </LineChart>
            </ResponsiveContainer>
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Difficulty by Hour of Day" className="chart-container">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={timePatternData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="hour" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="difficultyRate" fill="#ff4d4f" name="Difficulty Rate (%)" />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </Col>
      </Row>

      {/* Destination Analysis */}
      <Card title="Destination Difficulty Analysis" style={{ marginBottom: '24px' }}>
        <Table
          dataSource={destinations}
          columns={destinationColumns}
          pagination={{ pageSize: 10 }}
          rowKey="_id"
          scroll={{ x: 800 }}
        />
      </Card>

      {/* Operational Insights */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title="Common Difficulty Drivers">
            <List
              dataSource={[
                { label: 'Average Delay', value: `${insights.difficultyDrivers?.avgDelay?.toFixed(1) || 0} min` },
                { label: 'Average Load Factor', value: `${((insights.difficultyDrivers?.avgLoadFactor || 0) * 100).toFixed(1)}%` },
                { label: 'Ground Time Ratio', value: `${insights.difficultyDrivers?.avgGroundTimeRatio?.toFixed(2) || 0}` },
                { label: 'Special Requests', value: `${insights.difficultyDrivers?.avgSpecialRequests?.toFixed(1) || 0} per flight` },
                { label: 'Average Bags', value: `${insights.difficultyDrivers?.avgBags?.toFixed(1) || 0} per flight` },
              ]}
              renderItem={item => (
                <List.Item>
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                    <span>{item.label}</span>
                    <span style={{ fontWeight: 'bold' }}>{item.value}</span>
                  </div>
                </List.Item>
              )}
            />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Recommendations">
            <List
              dataSource={insights.recommendations || []}
              renderItem={item => (
                <List.Item className={`recommendation-item recommendation-${item.priority?.toLowerCase()}`}>
                  <div>
                    <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize: '12px', color: '#666', marginBottom: '8px' }}>
                      {item.description}
                    </div>
                    <div>
                      <Text strong>Actions:</Text>
                      <ul style={{ margin: '4px 0 0 16px', fontSize: '12px' }}>
                        {item.actions?.map((action, index) => (
                          <li key={index}>{action}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Analytics;
