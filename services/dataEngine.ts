

import { RawData, MARSContext, TrendDataPoint, EventMarker, AnalysisConfig, SearchTermReportItem, MicroAuditItem, KeywordComparisonItem, ActionLog, ActionLogItem, ChangeHistoryItem } from '../types';

export const calculateMARSMetrics = (data: RawData, config: AnalysisConfig): MARSContext => {
  const target_acoas = config.targetAcoas / 100;
  const target_acos = config.targetAcos / 100; // NEW: Break-even ACOS for micro-analysis
  
  // =====================================================================================
  // CORE DATE ENGINE: String-Based Logic (No Timezones)
  // =====================================================================================
  
  // 1. Helper: Normalize any input date string to "YYYY-MM-DD"
  const toISODateString = (raw: string | number | Date): string | null => {
    if (!raw) return null;
    const str = String(raw).trim().split(' ')[0]; // Remove time part

    const match = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (match) {
        const y = match[1];
        const m = match[2].padStart(2, '0');
        const d = match[3].padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    const d = new Date(raw);
    if (!isNaN(d.getTime())) {
       return d.toISOString().split('T')[0];
    }
    return null;
  };

  // 2. Calculate Ranges based on Adjustment Date
  const actionDateStr = config.adjustmentDate; 
  const actionDateUTC = new Date(actionDateStr);
  
  const addDays = (date: Date, days: number): string => {
      const result = new Date(date);
      result.setDate(result.getDate() + days);
      return result.toISOString().split('T')[0];
  };

  // Define Windows (Inclusive strings)
  const afterStartStr = addDays(actionDateUTC, 1);
  const afterEndStr = addDays(actionDateUTC, 7);
  
  const baselineEndStr = addDays(actionDateUTC, -1);
  const baselineStartStr = addDays(actionDateUTC, -7);

  const baselinePeriodStr = `${baselineStartStr.substring(5)} - ${baselineEndStr.substring(5)}`;
  const afterPeriodStr = `${afterStartStr.substring(5)} - ${afterEndStr.substring(5)}`;

  // NEW: Helper to check if a date is in excluded periods
  const isExcluded = (dateStr: string): boolean => {
      if (!config.excludedPeriods || config.excludedPeriods.length === 0) return false;
      return config.excludedPeriods.some(p => {
          return p.start && p.end && dateStr >= p.start && dateStr <= p.end;
      });
  };

  // 3. String-Based Filtering (Robust) with Exclusion
  const filterByStringRange = (items: any[], startStr: string, endStr: string) => {
      return items.filter(item => {
          if (!item["日期"]) return false;
          const dateKey = toISODateString(item["日期"]);
          if (!dateKey) return false;
          
          // Check range
          if (dateKey < startStr || dateKey > endStr) return false;
          
          // Check exclusion
          if (isExcluded(dateKey)) return false;

          return true;
      });
  };

  // NEW: Helper to calculate valid days count (excluding blocked dates)
  const countValidDays = (startStr: string, endStr: string): number => {
      let count = 0;
      let curr = new Date(startStr);
      // Set to noon to avoid DST/Timezone skipping issues
      curr.setUTCHours(12, 0, 0, 0);
      const end = new Date(endStr);
      end.setUTCHours(12, 0, 0, 0);

      while (curr <= end) {
          const dStr = curr.toISOString().split('T')[0];
          if (!isExcluded(dStr)) {
              count++;
          }
          curr.setDate(curr.getDate() + 1);
      }
      return count > 0 ? count : 1; // Prevent division by zero
  };

  const baselineDaysCount = countValidDays(baselineStartStr, baselineEndStr);
  const afterDaysCount = countValidDays(afterStartStr, afterEndStr);

  // =====================================================================================
  // DATA SEGMENTATION
  // =====================================================================================

  const baselineTerms = filterByStringRange(data.searchterm_report, baselineStartStr, baselineEndStr);
  const afterTerms = filterByStringRange(data.searchterm_report, afterStartStr, afterEndStr);

  const baseBiz = filterByStringRange(data.business_report, baselineStartStr, baselineEndStr);
  const afterBiz = filterByStringRange(data.business_report, afterStartStr, afterEndStr);

  // =====================================================================================
  // ACTION LOG PROCESSING
  // =====================================================================================
  
  const processActionHistory = (): ActionLog => {
      const onDayActions: ActionLogItem[] = [];
      const postDayActions: ActionLogItem[] = [];

      // Only using AMZ history as requested
      const allHistory = [
          ...(data.amz_change_history || []).map(i => ({ ...i, _src: 'AMZ' as const }))
      ];

      // Helper to classify action type
      const classifyAction = (item: ChangeHistoryItem): string => {
          const content = (item["执行操作"] || item["操作记录"] || "").toLowerCase();
          const target = (item["操作对象"] || item["对象类型"] || "").toLowerCase();
          
          if (content.includes('bid') || content.includes('竞价')) return 'BID_ADJ';
          if (content.includes('status') || content.includes('state') || content.includes('状态') || content.includes('pause') || content.includes('enable')) return 'STATUS_CHANGE';
          if (content.includes('budget') || content.includes('预算')) return 'BUDGET_ADJ';
          if (content.includes('placement') || content.includes('位置')) return 'PLACEMENT_ADJ';
          if (content.includes('negative') || content.includes('否定')) return 'NEGATIVE_KW';
          return 'OTHER';
      };

      const getDesc = (type: string): string => {
          switch(type) {
              case 'BID_ADJ': return '竞价调整 (Bid Adjustment)';
              case 'STATUS_CHANGE': return '状态变更 (Pause/Enable)';
              case 'BUDGET_ADJ': return '预算调整 (Budget)';
              case 'PLACEMENT_ADJ': return '广告位溢价 (Placement)';
              case 'NEGATIVE_KW': return '否定词添加 (Negative)';
              default: return '其他操作 (Other)';
          }
      };

      // Aggregation Maps
      const onDayMap = new Map<string, { count: number, examples: string[], source: 'AMZ'|'ERP' }>();
      const postDayMap = new Map<string, { count: number, examples: string[], source: 'AMZ'|'ERP' }>();

      allHistory.forEach(item => {
          // Date Parsing for History (Handles "2023-10-25 10:00:00" or similar)
          const rawDate = item["操作时间(北京)"] || item["操作时间(站点)"];
          const dateStr = toISODateString(rawDate);
          
          if (!dateStr) return;
          if (isExcluded(dateStr)) return; // Skip excluded days in logs too

          // FILTER: Ignore "Budget Status" / "预算状态" as requested
          const opContent = (item["执行操作"] || item["操作记录"] || "").toLowerCase();
          if (opContent.includes('预算状态') || opContent.includes('budget status')) return;

          const type = classifyAction(item);
          const detail = item["操作记录"] || (`${item["操作对象"]} ${item["执行操作"]}`);
          
          // Determine Bucket
          let targetMap: Map<string, { count: number, examples: string[], source: 'AMZ'|'ERP' }> | null = null;
          
          if (dateStr === actionDateStr) {
              targetMap = onDayMap;
          } else if (dateStr > actionDateStr && dateStr <= afterEndStr) {
              targetMap = postDayMap;
          }

          if (targetMap) {
              const key = type;
              if (!targetMap.has(key)) {
                  targetMap.set(key, { count: 0, examples: [], source: item._src });
              }
              const entry = targetMap.get(key)!;
              entry.count++;
              if (entry.examples.length < 3) {
                  entry.examples.push(detail);
              }
          }
      });

      // Convert Maps to Arrays
      onDayMap.forEach((val, key) => {
          onDayActions.push({ type: key, description: getDesc(key), count: val.count, examples: val.examples, source: val.source });
      });
      postDayMap.forEach((val, key) => {
          postDayActions.push({ type: key, description: getDesc(key), count: val.count, examples: val.examples, source: val.source });
      });

      return {
          on_action_date: onDayActions.sort((a,b) => b.count - a.count),
          post_action_date: postDayActions.sort((a,b) => b.count - a.count)
      };
  };

  const actionLog = processActionHistory();

  // =====================================================================================
  // METRICS CALCULATION
  // =====================================================================================

  const parseNum = (val: any): number => {
    if (typeof val === 'number') return val;
    if (!val) return 0;
    const str = String(val).replace(/[$,]/g, '').trim();
    if (str === '-') return 0;
    return parseFloat(str) || 0;
  };

  interface TermStats {
      spend: number;
      orders: number;
      sales: number;
      impressions: number;
      clicks: number;
      match_types: Set<string>; // Capture Match Types
  }
  
  const aggregateTerms = (items: SearchTermReportItem[]) => {
      const map = new Map<string, TermStats>();
      items.forEach(item => {
          const term = (item["用户搜索词"] || "").toLowerCase().trim();
          if (!term) return;
          
          const curr = map.get(term) || { spend: 0, orders: 0, sales: 0, impressions: 0, clicks: 0, match_types: new Set() };
          
          // Match Type Collection
          const mt = item["匹配类型"];
          if (mt) curr.match_types.add(mt);

          map.set(term, {
              spend: curr.spend + parseNum(item["花费"]),
              orders: curr.orders + parseNum(item["广告总订单量"]),
              sales: curr.sales + parseNum(item["广告总销售额"]),
              impressions: curr.impressions + parseNum(item["曝光量"]),
              clicks: curr.clicks + parseNum(item["点击量"]),
              match_types: curr.match_types
          });
      });
      return map;
  };

  const baselineMap = aggregateTerms(baselineTerms);
  const afterMap = aggregateTerms(afterTerms);

  // UPDATED: Now aggregates Ad metrics from Business Report directly
  const getBizTotals = (items: any[]) => {
      let s = { 
          totalSales: 0, totalOrders: 0, totalUnits: 0, totalSessions: 0,
          adSpend: 0, adSales: 0, adOrders: 0, adClicks: 0, adImpressions: 0
      };
      items.forEach(i => {
          s.totalSales += parseNum(i["实际销售额"]);
          s.totalOrders += parseNum(i["订单量"]); // Order Count
          s.totalUnits += parseNum(i["销量"]);   // Units (Sales Volume)
          s.totalSessions += parseNum(i["Sessions-Total"]);
          
          // Capture Ad Metrics from Business Report
          s.adSpend += parseNum(i["广告花费"]);
          s.adSales += parseNum(i["广告销售额"]);
          s.adOrders += parseNum(i["广告订单量"]);
          s.adClicks += parseNum(i["广告点击量"]);
          s.adImpressions += parseNum(i["广告曝光量"]);
      });
      return s;
  };

  const baseMacroTotal = getBizTotals(baseBiz);
  const afterMacroTotal = getBizTotals(afterBiz);

  // Still needed for Keyword Ranking Analysis, but not used for global stats
  const sumAdStats = (map: Map<string, TermStats>) => {
      let s = { spend: 0, orders: 0, sales: 0, impressions: 0, clicks: 0 };
      for (const v of map.values()) {
          s.spend += v.spend;
          s.orders += v.orders;
          s.sales += v.sales;
          s.impressions += v.impressions;
          s.clicks += v.clicks;
      }
      return s;
  };
  
  // NOTE: These are strictly for keyword-level aggregation verification if needed, 
  // but KPI board now uses baseMacroTotal properties.
  const baseAdTermsTotal = sumAdStats(baselineMap); 
  const afterAdTermsTotal = sumAdStats(afterMap);

  const calcAcos = (spend: number, sales: number) => sales > 0 ? spend / sales : 0;
  const calcCvr = (numerator: number, denominator: number) => denominator > 0 ? numerator / denominator : 0;
  const calcCtr = (clicks: number, impr: number) => impr > 0 ? clicks / impr : 0;
  const calcCpa = (spend: number, orders: number) => orders > 0 ? spend / orders : 0;
  // ASP updated to use Units as denominator
  const calcAsp = (sales: number, units: number) => units > 0 ? sales / units : 0;

  // UPDATED: Calculate Global KPIs using Business Report Data (baseMacroTotal)
  const baseline_acoas = calcAcos(baseMacroTotal.adSpend, baseMacroTotal.totalSales);
  const after_acoas = calcAcos(afterMacroTotal.adSpend, afterMacroTotal.totalSales);
  
  // NEW: Standard Ad ACOS (Macro View from Business Report)
  const baseline_ad_acos = calcAcos(baseMacroTotal.adSpend, baseMacroTotal.adSales);
  const after_ad_acos = calcAcos(afterMacroTotal.adSpend, afterMacroTotal.adSales);

  // Organic Orders: Uses "Order Count" - "Ad Order Count"
  const baseline_organic_pct = baseMacroTotal.totalOrders > 0 ? (baseMacroTotal.totalOrders - baseMacroTotal.adOrders) / baseMacroTotal.totalOrders : 0;
  const after_organic_pct = afterMacroTotal.totalOrders > 0 ? (afterMacroTotal.totalOrders - afterMacroTotal.adOrders) / afterMacroTotal.totalOrders : 0;

  // --- TOP KEYWORDS ANALYTICS ---
  // MODIFIED: Use "Best Rank per Day" Strategy instead of simple average
  const getAvgRank = (term: string, startStr: string, endStr: string) => {
    // 1. Filter relevant rows
    const relevant = data.organic_ranking.filter(r => {
        if (!r["日期"]) return false;
        const rd = toISODateString(r["日期"]);
        // Check exclusion
        if (rd && isExcluded(rd)) return false;
        // Check range and term
        return rd && rd >= startStr && rd <= endStr && (r["关键词"] || "").toLowerCase().trim() === term && r["自然排名"];
    });

    if (relevant.length === 0) return null;

    // 2. Group by Date and find Min (Best) Rank for each day
    // This handles cases where multiple ASINs rank for the same term on the same day.
    const dailyBestMap = new Map<string, number>();

    relevant.forEach(item => {
        const dStr = toISODateString(item["日期"]);
        if (!dStr) return;

        const rank = parseNum(item["自然排名"]);
        if (rank <= 0) return; // Ignore invalid ranks

        const currentBest = dailyBestMap.get(dStr);
        // Lower rank number is better (1 is best)
        if (currentBest === undefined || rank < currentBest) {
            dailyBestMap.set(dStr, rank);
        }
    });

    if (dailyBestMap.size === 0) return null;

    // 3. Average the daily bests
    let sumRank = 0;
    dailyBestMap.forEach(rank => sumRank += rank);
    
    return sumRank / dailyBestMap.size;
  };

  const topKeywords: KeywordComparisonItem[] = Array.from(baselineMap.entries())
    .sort((a, b) => b[1].orders - a[1].orders)
    .slice(0, 5)
    .map(([term, baseStat]) => {
      const afterStat = afterMap.get(term) || { spend: 0, orders: 0, sales: 0, impressions: 0, clicks: 0 };
      const baseRank = getAvgRank(term, baselineStartStr, baselineEndStr);
      const afterRank = getAvgRank(term, afterStartStr, afterEndStr);
      
      return {
        term,
        // UPDATED: Use Daily Averages for Orders and Spend to account for different period lengths
        baseline_orders: baseStat.orders / (baselineDaysCount || 1),
        after_orders: afterStat.orders / (afterDaysCount || 1),
        baseline_spend: baseStat.spend / (baselineDaysCount || 1),
        after_spend: afterStat.spend / (afterDaysCount || 1),

        baseline_cpa: calcCpa(baseStat.spend, baseStat.orders),
        after_cpa: calcCpa(afterStat.spend, afterStat.orders),
        baseline_cvr: calcCvr(baseStat.orders, baseStat.clicks),
        after_cvr: calcCvr(afterStat.orders, afterStat.clicks),
        rank_change: (baseRank !== null && afterRank !== null) ? (afterRank - baseRank) : null,
        baseline_rank: baseRank,
        after_rank: afterRank
      };
    });

  // NEW: Create exclusion set from Top 5 Keywords
  const topKeywordsSet = new Set(topKeywords.map(k => k.term));

  // --- MICRO AUDIT LOGIC (侦察兵系统) ---
  const collateral_damage: MicroAuditItem[] = [];
  const new_waste: MicroAuditItem[] = [];

  const allTerms = new Set([...baselineMap.keys(), ...afterMap.keys()]);
  
  // Pre-calculate Store Level Metrics for Dynamic Thresholds
  const storeAvgAsp = calcAsp(baseMacroTotal.totalSales, baseMacroTotal.totalUnits) || 10; // Use Units for Store ASP
  const storeAvgCvr = calcCvr(baseMacroTotal.totalUnits, baseMacroTotal.totalSessions); // Use Units for Store CVR
  
  // CORRECTED: Use Target ACOS (Break-even), NOT Target ACOAS (TACOS) for keyword-level CPA targets
  const targetCpa = storeAvgAsp * target_acos; 

  allTerms.forEach(term => {
      // EXCLUSION: If term is already in Top 5, skip Micro-Audit to avoid redundancy/contradiction
      if (topKeywordsSet.has(term)) return;

      const base = baselineMap.get(term) || { spend: 0, orders: 0, sales: 0, impressions: 0, clicks: 0, match_types: new Set() };
      const after = afterMap.get(term) || { spend: 0, orders: 0, sales: 0, impressions: 0, clicks: 0, match_types: new Set() };

      // Calculate Percentages (0-100 scale for UI)
      const baseAcos = calcAcos(base.spend, base.sales) * 100;
      const afterAcos = calcAcos(after.spend, after.sales) * 100;
      const baseCvr = calcCvr(base.orders, base.clicks) * 100;
      const afterCvr = calcCvr(after.orders, after.clicks) * 100;

      // Calculate Extended Metrics for "Top 5 Style" Consistency
      const baseCpa = calcCpa(base.spend, base.orders);
      const afterCpa = calcCpa(after.spend, after.orders);
      const baseCvrVal = calcCvr(base.orders, base.clicks); // Decimal
      const afterCvrVal = calcCvr(after.orders, after.clicks); // Decimal
      
      // Rank lookup only for qualifying items (to save perf)
      let baseRank: number | null = null;
      let afterRank: number | null = null;

      // Common Comparison Stats Container
      const buildStats = (bRank: number | null, aRank: number | null): MicroAuditItem => ({
          term,
          impressions: after.impressions,
          spend: after.spend,
          acos: afterAcos,
          cvr: afterCvr,
          status: '', // To be filled
          rank_change: (bRank !== null && aRank !== null) ? (aRank - bRank) : undefined,

          // Extended B vs A fields
          // UPDATED: Use Daily Averages for Orders and Spend
          baseline_orders: base.orders / (baselineDaysCount || 1),
          after_orders: after.orders / (afterDaysCount || 1),
          baseline_spend: base.spend / (baselineDaysCount || 1),
          after_spend: after.spend / (afterDaysCount || 1),
          
          baseline_acos: baseAcos,
          after_acos: afterAcos,
          clicks: after.clicks,
          match_type: Array.from(after.match_types).join(', '),

          // Granular metrics for display consistency
          baseline_rank: bRank,
          after_rank: aRank,
          baseline_cpa: baseCpa,
          after_cpa: afterCpa,
          baseline_cvr: baseCvrVal,
          after_cvr: afterCvrVal
      });

      // =====================================================================
      // 1. ⚠️ Collateral Damage (误杀检查) - PROFITABILITY LOGIC
      // =====================================================================
      // Criteria:
      // 1. Proven Converter: Baseline Daily Orders >= 0.5 (Velocity).
      // 2. Profitability: Baseline CPA <= Target CPA.
      // 3. Trigger: Spend dropped > 30%.
      
      const baseDailyOrders = base.orders / (baselineDaysCount || 1);

      if (baseDailyOrders >= 0.5 && baseCpa <= targetCpa) { 
          // Check if spend dropped by more than 30% (retaining < 70%)
          const isCutOff = after.spend < (base.spend * 0.7);
          
          if (isCutOff) {
              // Lazy load rank only if needed
              if (baseRank === null) baseRank = getAvgRank(term, baselineStartStr, baselineEndStr);
              if (afterRank === null) afterRank = getAvgRank(term, afterStartStr, afterEndStr);

              const item = buildStats(baseRank, afterRank);
              item.status = "高转化词被断流";
              collateral_damage.push(item);
          }
      }

      // =====================================================================
      // 2. 🗑️ New Waste (漏网之鱼) - UPDATED LOGIC
      // =====================================================================
      // Criteria (User Specified):
      // 1. Spend > 0
      // 2. (Zero Orders) OR (ACOS > Target ACOS).
      
      if (after.spend > 0) {
          // Use Target ACOS directly as requested
          const isInefficient = after.orders === 0 || afterAcos > config.targetAcos; 

          if (isInefficient) {
               // Lazy load rank
               if (baseRank === null) baseRank = getAvgRank(term, baselineStartStr, baselineEndStr);
               if (afterRank === null) afterRank = getAvgRank(term, afterStartStr, afterEndStr);

               const item = buildStats(baseRank, afterRank);
               item.status = after.orders === 0 ? "烧钱无转化" : "ACOS超标";
               new_waste.push(item);
          }
      }
  });

  // Sort and Slice for UI
  collateral_damage.sort((a,b) => (a.baseline_orders || 0) - (b.baseline_orders || 0)).reverse().splice(10); // Sort by Lost Orders
  new_waste.sort((a,b) => b.spend - a.spend).splice(10); // Top 10 by Wasted Spend (Using Total Spend for sorting magnitude)


  // --- A9 FLYWHEEL EVALUATION ---
  // FIX: Use Daily Average UNITS (Velocity) for velocity check to handle different period lengths
  const baseDailyTotalUnits = baseMacroTotal.totalUnits / (baselineDaysCount || 1);
  const afterDailyTotalUnits = afterMacroTotal.totalUnits / (afterDaysCount || 1);
  
  const velocityMaintained = afterDailyTotalUnits >= baseDailyTotalUnits * 0.95;
  const targetMet = after_acoas <= target_acoas;
  const flywheelStalled = after_organic_pct < baseline_organic_pct && !velocityMaintained;

  const goalAchieved = targetMet && velocityMaintained;
  
  let conclusion = "";
  if (goalAchieved) {
    conclusion = "🎯 飞轮健康：成功压降 ACOAS 并维持了销售速率 (Sales Velocity)。系统判定本次调整有效清洗了低效流量，且未损伤父体权重。";
  } else if (flywheelStalled) {
    conclusion = "🛑 飞轮骤停：虽然可能降低了广告费，但导致父体日均销量 (Daily Units) 暴跌及自然单占比下降。A9 权重正在流失，建议立即恢复核心词预算。";
  } else if (!targetMet) {
    conclusion = "⚠️ 效能不足：调整后 ACOAS 仍未达标。尽管销量稳定，但流量结构仍显冗余，需进一步深挖高转化长尾词。";
  } else {
    conclusion = "📊 震荡运行：指标变动在正常波动范围内，建议继续观察一周以确认趋势。";
  }

  // --- Generate Trend Data for Chart ---
  const trendData: TrendDataPoint[] = [];
  const dateMap = new Map<string, { totalSales: number, adSpend: number, adSales: number, organicSales: number, totalOrders: number, totalUnits: number, adOrders: number, totalSessions: number }>();
  
  const addToMap = (dateStr: string, stats: Partial<{ totalSales: number, adSpend: number, adSales: number, totalOrders: number, totalUnits: number, adOrders: number, totalSessions: number }>) => {
      if (!dateMap.has(dateStr)) {
          dateMap.set(dateStr, { totalSales: 0, adSpend: 0, adSales: 0, organicSales: 0, totalOrders: 0, totalUnits: 0, adOrders: 0, totalSessions: 0 });
      }
      const entry = dateMap.get(dateStr)!;
      if (stats.totalSales) entry.totalSales += stats.totalSales;
      if (stats.adSpend) entry.adSpend += stats.adSpend;
      if (stats.adSales) entry.adSales += stats.adSales;
      if (stats.totalOrders) entry.totalOrders += stats.totalOrders;
      if (stats.totalUnits) entry.totalUnits += stats.totalUnits; // Accumulate Units
      if (stats.adOrders) entry.adOrders += stats.adOrders;
      if (stats.totalSessions) entry.totalSessions += stats.totalSessions;
  };

  // UPDATED: Only iterate Business Report for trend data (single source of truth)
  data.business_report.forEach(item => {
      const dStr = toISODateString(item["日期"]);
      if (dStr && dStr >= baselineStartStr && dStr <= afterEndStr) {
          if (!isExcluded(dStr)) { 
            addToMap(dStr, {
                totalSales: parseNum(item["实际销售额"]),
                totalOrders: parseNum(item["订单量"]),
                totalUnits: parseNum(item["销量"]), // Capture Units for CVR
                totalSessions: parseNum(item["Sessions-Total"]),
                // Add ad metrics from here
                adSpend: parseNum(item["广告花费"]),
                adSales: parseNum(item["广告销售额"]),
                adOrders: parseNum(item["广告订单量"])
            });
          }
      }
  });
  
  // REMOVED: data.searchterm_report.forEach loop for trend data
  
  Array.from(dateMap.keys()).sort().forEach(dateStr => {
      const stats = dateMap.get(dateStr)!;
      trendData.push({
          date: dateStr,
          totalSales: stats.totalSales,
          adSales: stats.adSales,
          organicSales: stats.totalSales - stats.adSales,
          // UPDATED: acos now represents TACOS (Total Ad Spend / Total Sales)
          acos: stats.totalSales > 0 ? (stats.adSpend / stats.totalSales) * 100 : 0,
          adSpend: stats.adSpend,
          // UPDATED: CVR = Total Units / Total Sessions
          cvr: stats.totalSessions > 0 ? (stats.totalUnits / stats.totalSessions) * 100 : 0 
      });
  });

  // Calculate Daily Averages for "Velocity" comparison (Fix for uneven days)
  const baseDailySales = baseMacroTotal.totalSales / baselineDaysCount;
  const afterDailySales = afterMacroTotal.totalSales / afterDaysCount;
  
  const baseDailyOrgOrders = (baseMacroTotal.totalOrders - baseMacroTotal.adOrders) / baselineDaysCount;
  const afterDailyOrgOrders = (afterMacroTotal.totalOrders - afterMacroTotal.adOrders) / afterDaysCount;

  // Identify Parent ASIN: Prioritize "父ASIN" field, fallback to "ASIN"
  const identifyParentAsin = (): string => {
    const rows = data.business_report || [];
    if (rows.length === 0) return "Unknown";

    // 1. Prioritize "父ASIN" (Parent ASIN) field
    // Count frequency to find the main Parent ASIN in case of mixed data (Child items)
    const parentCounts = new Map<string, number>();
    rows.forEach(row => {
        const p = row["父ASIN"];
        if (p && String(p).trim()) {
            const val = String(p).trim();
            parentCounts.set(val, (parentCounts.get(val) || 0) + 1);
        }
    });

    if (parentCounts.size > 0) {
        // Return most frequent Parent ASIN
        return Array.from(parentCounts.entries()).sort((a,b) => b[1] - a[1])[0][0];
    }

    // 2. Fallback to "ASIN" field
    return rows[0]["ASIN"] || "Unknown";
  };

  return {
    context: {
      asin: identifyParentAsin(),
      baseline_period: baselinePeriodStr,
      after_period: afterPeriodStr,
      baseline_days: baselineDaysCount, 
      after_days: afterDaysCount,      
      excluded_dates: config.excludedPeriods 
        .filter(p => p.start && p.end)
        .map(p => `${p.start.substring(5)}~${p.end.substring(5)}`)
    },
    metrics: {
      // FIX: Use Daily Average for Change calculation instead of Total Period calculation
      daily_sales_change: baseDailySales === 0 ? 0 : (afterDailySales - baseDailySales) / baseDailySales,
      daily_organic_orders_change: baseDailyOrgOrders === 0 ? 0 : (afterDailyOrgOrders - baseDailyOrgOrders) / baseDailyOrgOrders,
      
      acoas_change: after_acoas - baseline_acoas,
      // Update CVR calculation to use Business Report Data
      ad_cvr_change: calcCvr(afterMacroTotal.adOrders, afterMacroTotal.adClicks) - calcCvr(baseMacroTotal.adOrders, baseMacroTotal.adClicks),

      baseline_sales: baseDailySales,
      
      // UPDATED: baseline_orders now represents Velocity (Daily Units), matching ComparisonModule label
      baseline_orders: baseMacroTotal.totalUnits / baselineDaysCount,
      // UPDATED: ASP using Units
      baseline_asp: calcAsp(baseMacroTotal.totalSales, baseMacroTotal.totalUnits),
      baseline_acoas,
      baseline_organic_pct,
      // Update these to use Business Report Ad Data
      baseline_cvr: calcCvr(baseMacroTotal.adOrders, baseMacroTotal.adClicks),
      baseline_ctr: calcCtr(baseMacroTotal.adClicks, baseMacroTotal.adImpressions),
      baseline_cpa: calcCpa(baseMacroTotal.adSpend, baseMacroTotal.adOrders),
      // UPDATED: Total CVR using Units/Sessions
      baseline_total_cvr: calcCvr(baseMacroTotal.totalUnits, baseMacroTotal.totalSessions),
      baseline_ad_acos, // ADDED

      after_sales: afterDailySales,
      
      // UPDATED: after_orders now represents Velocity (Daily Units)
      after_orders: afterMacroTotal.totalUnits / afterDaysCount,
      // UPDATED: ASP using Units
      after_asp: calcAsp(afterMacroTotal.totalSales, afterMacroTotal.totalUnits),
      after_acoas,
      after_organic_pct,
      // Update these to use Business Report Ad Data
      after_cvr: calcCvr(afterMacroTotal.adOrders, afterMacroTotal.adClicks),
      after_ctr: calcCtr(afterMacroTotal.adClicks, afterMacroTotal.adImpressions),
      after_cpa: calcCpa(afterMacroTotal.adSpend, afterMacroTotal.adOrders),
      // UPDATED: Total CVR using Units/Sessions
      after_total_cvr: calcCvr(afterMacroTotal.totalUnits, afterMacroTotal.totalSessions),
      after_ad_acos, // ADDED

      baseline_org_orders: baseDailyOrgOrders, 
      after_org_orders: afterDailyOrgOrders, 
      
      target_acoas,
      target_acos, // Return for debugging/context if needed
      target_cvr: config.targetCvr / 100,
      target_cpa: targetCpa, // ADDED: Return calculated Target CPA for UI
    },
    trend_data: trendData,
    events: [{ date: actionDateStr, label: 'Action Taken', type: 'neutral' }],
    diagnosis: {
      logic_alignment: goalAchieved ? 'Aligned' : 'Critical Failure',
      flywheel_status: flywheelStalled ? 'Stalled' : (goalAchieved ? 'Accelerating' : 'Spinning'),
      motivation: `Optimization (A9 Threshold: ${(target_acoas*100).toFixed(0)}%)`,
      goal_achieved: goalAchieved,
      conclusion
    },
    action_features: { negative_keyword_count: actionLog.on_action_date.filter(x => x.type === 'NEGATIVE_KW').reduce((a,b)=>a+b.count, 0), tos_bid_adjustment: actionLog.on_action_date.some(x => x.type === 'PLACEMENT_ADJ') ? 'Adjusted' : 'Unchanged' },
    action_log: actionLog, 
    micro_audit: { 
      collateral_damage: collateral_damage, 
      new_waste: new_waste 
    },
    top_keywords: topKeywords,
    strategic_plan: []
  };
};