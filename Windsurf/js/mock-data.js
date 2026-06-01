/**
 * 苇渡智利车队管理系统 - Mock 模拟数据
 * mock-data.js
 */

const MockData = {
  // ==========================================
  // 车辆数据 (50条)
  // ==========================================
  vehicles: [],
  
  // ==========================================
  // 围栏数据 (20条)
  // ==========================================
  fences: [],
  
  // ==========================================
  // 围栏报警记录 (30条)
  // ==========================================
  fenceAlerts: [],
  
  // ==========================================
  // 故障报警记录 (30条)
  // ==========================================
  faultAlerts: [],
  
  // ==========================================
  // 电池报警记录 (30条)
  // ==========================================
  batteryAlerts: [],
  
  // ==========================================
  // 驾驶预警记录 (50条)
  // ==========================================
  drivingRecords: [],
  
  // ==========================================
  // 驾驶报告 (30条)
  // ==========================================
  drivingReports: [],
  
  // ==========================================
  // 充电记录 (30条)
  // ==========================================
  chargeRecords: [],
  
  // ==========================================
  // 放电记录 (30条)
  // ==========================================
  dischargeRecords: [],

  // ==========================================
  // 基础统计数据
  // ==========================================
  stats: {},

  // ==========================================
  // 驾驶风险分布数据 (24小时)
  // ==========================================
  drivingRiskData: [],

  // ==========================================
  // 车辆位置数据 (用于地图)
  // ==========================================
  vehiclePositions: [],

  // ==========================================
  // 预警排行榜
  // ==========================================
  alertRanking: [],

  // ==========================================
  // 初始化所有数据
  // ==========================================
  init() {
    this.generateVehicles();
    this.generateFences();
    this.generateFenceAlerts();
    this.generateFaultAlerts();
    this.generateBatteryAlerts();
    this.generateDrivingRecords();
    this.generateDrivingReports();
    this.generateChargeRecords();
    this.generateDischargeRecords();
    this.generateStats();
    this.generateDrivingRiskData();
    this.generateVehiclePositions();
    this.generateAlertRanking();
  },

  // 生成智利车牌号
  _genPlate(index) {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const prefix = 'WD';
    const suffix = String(index).padStart(2, '0');
    return `${prefix}${letters[index % 26]}C-${suffix}`;
  },

  // 生成VIN码
  _genVin(index) {
    const chars = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789';
    let vin = 'LWD';
    for (let i = 0; i < 14; i++) {
      vin += chars[Math.floor(Math.random() * chars.length)];
    }
    return vin;
  },

  // 随机颜色
  _randomColor() {
    const colors = ['珍珠白', '极夜黑', '星空银', '深海蓝', '烈焰红', '冰川灰'];
    return colors[Math.floor(Math.random() * colors.length)];
  },

  // 随机日期
  _randomDate(start, end) {
    const d = new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
    return d;
  },

  _formatDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  _formatDateTime(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    const h = String(date.getHours()).padStart(2, '0');
    const min = String(date.getMinutes()).padStart(2, '0');
    const s = String(date.getSeconds()).padStart(2, '0');
    return `${y}-${m}-${d} ${h}:${min}:${s}`;
  },

  // ==========================================
  // 生成车辆数据
  // ==========================================
  generateVehicles() {
    const models = ['苇渡E700'];
    const batteryVers = ['420km版'];
    const now = new Date();
    
    for (let i = 1; i <= 50; i++) {
      const purchaseDate = this._randomDate(new Date('2023-01-01'), new Date('2025-03-01'));
      const ageMonths = Math.floor((now - purchaseDate) / (30 * 24 * 60 * 60 * 1000));
      const ageYears = Math.floor(ageMonths / 12);
      const ageMonthsRemain = ageMonths % 12;
      
      this.vehicles.push({
        id: i,
        plate: this._genPlate(i),
        vin: this._genVin(i),
        model: models[0],
        color: this._randomColor(),
        batteryVer: batteryVers[0],
        purchaseDate: this._formatDate(purchaseDate),
        age: `${ageYears}年${ageMonthsRemain}个月`,
        totalMileage: Math.floor(Math.random() * 80000 + 5000),
        batteryLevel: Math.floor(Math.random() * 60 + 40),
        isOnline: Math.random() > 0.15,
      });
    }
  },

  // ==========================================
  // 生成围栏数据
  // ==========================================
  generateFences() {
    const fenceNames = ['圣地亚哥东区', '普罗维登西亚', '拉斯孔德斯', '维塔库拉', '洛巴内切亚', '圣地亚哥中心', '迈普', '普达韦尔', '基利库拉', '拉雷纳'];
    const types = ['出栏', '入栏'];
    
    for (let i = 1; i <= 20; i++) {
      const vehicleCount = Math.floor(Math.random() * 3) + 1;
      const plates = [];
      for (let j = 0; j < vehicleCount; j++) {
        plates.push(this._genPlate(Math.floor(Math.random() * 50) + 1));
      }
      
      this.fences.push({
        id: i,
        name: fenceNames[i % fenceNames.length] + (i > fenceNames.length ? ` ${Math.ceil(i / fenceNames.length)}` : ''),
        type: types[i % 2],
        vehicles: [...new Set(plates)].join(', '),
        status: Math.random() > 0.2 ? '启用' : '禁用',
        createTime: this._formatDateTime(this._randomDate(new Date('2024-01-01'), new Date('2025-05-01'))),
      });
    }
  },

  // ==========================================
  // 生成围栏报警
  // ==========================================
  generateFenceAlerts() {
    const types = ['出栏', '入栏'];
    
    for (let i = 1; i <= 30; i++) {
      this.fenceAlerts.push({
        id: i,
        plate: this._genPlate(Math.floor(Math.random() * 50) + 1),
        alertTime: this._formatDateTime(this._randomDate(new Date('2025-05-01'), new Date('2025-05-21'))),
        riskType: types[Math.floor(Math.random() * types.length)],
      });
    }
    // 按时间降序
    this.fenceAlerts.sort((a, b) => b.alertTime.localeCompare(a.alertTime));
  },

  // ==========================================
  // 生成故障报警
  // ==========================================
  generateFaultAlerts() {
    const types = ['VDC故障报警', 'CDCU故障报警', 'BDCU故障报警', 'ADAS故障报警'];
    
    for (let i = 1; i <= 30; i++) {
      this.faultAlerts.push({
        id: i,
        plate: this._genPlate(Math.floor(Math.random() * 50) + 1),
        alertTime: this._formatDateTime(this._randomDate(new Date('2025-05-01'), new Date('2025-05-21'))),
        riskType: types[Math.floor(Math.random() * types.length)],
        repaired: Math.random() > 0.6,
      });
    }
    this.faultAlerts.sort((a, b) => b.alertTime.localeCompare(a.alertTime));
  },

  // ==========================================
  // 生成电池报警
  // ==========================================
  generateBatteryAlerts() {
    const types = ['温度差异报警', '电池高温报警', 'SOC低报警', 'SOC跳变报警', '充电故障报警'];
    
    for (let i = 1; i <= 30; i++) {
      this.batteryAlerts.push({
        id: i,
        plate: this._genPlate(Math.floor(Math.random() * 50) + 1),
        alertTime: this._formatDateTime(this._randomDate(new Date('2025-05-01'), new Date('2025-05-21'))),
        riskType: types[Math.floor(Math.random() * types.length)],
        repaired: Math.random() > 0.6,
      });
    }
    this.batteryAlerts.sort((a, b) => b.alertTime.localeCompare(a.alertTime));
  },

  // ==========================================
  // 生成驾驶预警记录
  // ==========================================
  generateDrivingRecords() {
    const riskEvents = ['急加速', '急转弯', '急减速', '侧翻', '疲劳驾驶', '对车AEB制动', '对人AEB制动', '对车AEB预警', '对人AEB预警'];
    const locations = ['Av. Apoquindo 4500', 'Av. Providencia 2000', 'Av. Las Condes 12000', 'Av. Vitacura 5000', 'Av. Kennedy 9000', 'Av. Libertador Bernardo O Higgins 1000', 'Av. Vicuña Mackenna 6000', 'Av. La Florida 8000'];
    
    for (let i = 1; i <= 50; i++) {
      this.drivingRecords.push({
        id: i,
        plate: this._genPlate(Math.floor(Math.random() * 50) + 1),
        riskEvent: riskEvents[Math.floor(Math.random() * riskEvents.length)],
        triggerTime: this._formatDateTime(this._randomDate(new Date('2025-05-01'), new Date('2025-05-21'))),
        location: locations[Math.floor(Math.random() * locations.length)],
        speed: Math.floor(Math.random() * 80 + 20),
      });
    }
    this.drivingRecords.sort((a, b) => b.triggerTime.localeCompare(a.triggerTime));
  },

  // ==========================================
  // 生成驾驶报告
  // ==========================================
  generateDrivingReports() {
    for (let i = 1; i <= 30; i++) {
      const score = Math.floor(Math.random() * 100);
      let riskLevel;
      if (score < 60) riskLevel = 1;
      else if (score < 80) riskLevel = 2;
      else if (score < 90) riskLevel = 3;
      else riskLevel = 0;
      
      const reportDate = new Date('2025-04-21');
      reportDate.setDate(reportDate.getDate() - (i - 1) * 1);
      
      this.drivingReports.push({
        id: i,
        reportTime: this._formatDate(reportDate),
        plate: this._genPlate(Math.floor(Math.random() * 50) + 1),
        riskLevel: riskLevel,
        mileage: Math.floor(Math.random() * 500 + 50),
        riskCount: Math.floor(Math.random() * 20),
        score: score,
        // 详情数据
        vin: this._genVin(i),
        model: '苇渡E700',
        color: this._randomColor(),
        age: `${Math.floor(Math.random() * 3 + 1)}年`,
        totalMileage: Math.floor(Math.random() * 5000 + 500),
        totalDuration: Math.floor(Math.random() * 100 + 20),
        nightMileage: Math.floor(Math.random() * 200 + 10),
        nightDuration: Math.floor(Math.random() * 30 + 2),
        continuousDrive: Math.floor(Math.random() * 60),
        fatiguePer100km: Math.floor(Math.random() * 30 + 5),
        aebPer100km: Math.floor(Math.random() * 10 + 1),
        rapidAccelCount: Math.floor(Math.random() * 15),
        rapidDecelCount: Math.floor(Math.random() * 12),
        sharpTurnCount: Math.floor(Math.random() * 8),
        // 每日里程趋势 (7天)
        dailyMileage: Array.from({length: 7}, () => Math.floor(Math.random() * 80 + 10)),
        // 驾驶时间段占比
        dayRatio: Math.floor(Math.random() * 30 + 60),
        nightRatio: Math.floor(Math.random() * 30 + 10),
        // 区域分布
        areaDistribution: [
          { name: '圣地亚哥', ratio: Math.floor(Math.random() * 30 + 40) },
          { name: '普罗维登西亚', ratio: Math.floor(Math.random() * 15 + 10) },
          { name: '拉斯孔德斯', ratio: Math.floor(Math.random() * 15 + 10) },
          { name: '维塔库拉', ratio: Math.floor(Math.random() * 10 + 5) },
          { name: '其他区域', ratio: 0 },
        ],
        // 风险事件趋势 (7天)
        riskTrend: Array.from({length: 7}, () => Math.floor(Math.random() * 10)),
      });
      
      // 计算其他区域占比
      const sum = this.drivingReports[i-1].areaDistribution.slice(0, 4).reduce((a, b) => a + b.ratio, 0);
      this.drivingReports[i-1].areaDistribution[4].ratio = Math.max(0, 100 - sum);
    }
    this.drivingReports.sort((a, b) => b.reportTime.localeCompare(a.reportTime));
  },

  // ==========================================
  // 生成充电记录
  // ==========================================
  generateChargeRecords() {
    for (let i = 1; i <= 30; i++) {
      const beforeCharge = Math.floor(Math.random() * 40 + 10);
      const afterCharge = Math.floor(Math.random() * 20 + 80);
      
      this.chargeRecords.push({
        id: i,
        plate: this._genPlate(Math.floor(Math.random() * 50) + 1),
        chargeTime: this._formatDateTime(this._randomDate(new Date('2025-05-01'), new Date('2025-05-21'))),
        voltage: (Math.random() * 100 + 350).toFixed(1),
        current: (Math.random() * 50 + 100).toFixed(1),
        power: (Math.random() * 30 + 40).toFixed(1),
        beforeCharge: beforeCharge,
        afterCharge: afterCharge,
        duration: Math.floor(Math.random() * 120 + 30),
      });
    }
    this.chargeRecords.sort((a, b) => b.chargeTime.localeCompare(a.chargeTime));
  },

  // ==========================================
  // 生成放电记录
  // ==========================================
  generateDischargeRecords() {
    for (let i = 1; i <= 30; i++) {
      const beforeDischarge = Math.floor(Math.random() * 20 + 80);
      const afterDischarge = Math.floor(Math.random() * 40 + 10);
      
      this.dischargeRecords.push({
        id: i,
        plate: this._genPlate(Math.floor(Math.random() * 50) + 1),
        dischargeTime: this._formatDateTime(this._randomDate(new Date('2025-05-01'), new Date('2025-05-21'))),
        voltage: (Math.random() * 100 + 350).toFixed(1),
        current: (Math.random() * 50 + 100).toFixed(1),
        power: (Math.random() * 30 + 40).toFixed(1),
        beforeDischarge: beforeDischarge,
        afterDischarge: afterDischarge,
        duration: Math.floor(Math.random() * 120 + 30),
      });
    }
    this.dischargeRecords.sort((a, b) => b.dischargeTime.localeCompare(a.dischargeTime));
  },

  // ==========================================
  // 生成统计数据
  // ==========================================
  generateStats() {
    const total = this.vehicles.length;
    const online = this.vehicles.filter(v => v.isOnline).length;
    const offline = total - online;
    
    this.stats = {
      totalVehicles: total,
      online: online,
      offline: offline,
      todayMileage: Math.floor(Math.random() * 5000 + 2000),
      totalMileage: this.vehicles.reduce((sum, v) => sum + v.totalMileage, 0),
      todayDriveAlert: Math.floor(Math.random() * 30 + 10),
      todayFenceAlert: Math.floor(Math.random() * 10 + 2),
      todayFaultAlert: Math.floor(Math.random() * 8 + 1),
      todayLowBattery: Math.floor(Math.random() * 5),
    };
  },

  // ==========================================
  // 生成驾驶风险分布数据
  // ==========================================
  generateDrivingRiskData() {
    const riskTypes = ['急加速', '急转弯', '急减速', '侧翻', '疲劳驾驶', '对车AEB制动', '对人AEB制动', '对车AEB预警', '对人AEB预警'];
    const hours = Array.from({length: 24}, (_, i) => i);
    
    this.drivingRiskData = riskTypes.map((name, idx) => ({
      name: name,
      type: 'bar',
      data: hours.map(() => Math.floor(Math.random() * (idx === 0 ? 8 : idx === 2 ? 6 : 4))),
    }));
  },

  // ==========================================
  // 生成车辆位置 (模拟智利圣地亚哥)
  // ==========================================
  generateVehiclePositions() {
    // 圣地亚哥中心坐标: -33.4489, -70.6693
    const centerLat = -33.4489;
    const centerLng = -70.6693;
    
    this.vehiclePositions = this.vehicles.map((v, i) => ({
      id: v.id,
      plate: v.plate,
      lat: centerLat + (Math.random() - 0.5) * 0.15,
      lng: centerLng + (Math.random() - 0.5) * 0.15,
      batteryLevel: v.batteryLevel,
      speed: v.isOnline ? Math.floor(Math.random() * 80) : 0,
      totalMileage: v.totalMileage,
      isOnline: v.isOnline,
    }));
  },

  // ==========================================
  // 生成预警排行榜
  // ==========================================
  generateAlertRanking() {
    const plates = [];
    for (let i = 1; i <= 50; i++) {
      plates.push(this._genPlate(i));
    }
    
    this.alertRanking = plates.map((plate, i) => ({
      plate: plate,
      count: Math.floor(Math.random() * 30 + 1),
    })).sort((a, b) => b.count - a.count);
  },

  // ==========================================
  // 获取分页数据
  // ==========================================
  getPageData(data, page, pageSize = 10) {
    const start = (page - 1) * pageSize;
    const end = start + pageSize;
    return {
      list: data.slice(start, end),
      total: data.length,
      page: page,
      pageSize: pageSize,
      totalPages: Math.ceil(data.length / pageSize),
    };
  },
};

// 初始化数据
MockData.init();
