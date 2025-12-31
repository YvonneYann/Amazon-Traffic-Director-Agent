

export interface SearchTermReportItem {
  "日期": string;
  "广告类型": string;
  "投放类型": string;
  "币种": string;
  "用户搜索词": string;
  "投放/否定类型": string | null;
  "投放名称": string;
  "匹配类型": string;
  "有效状态": string;
  "竞价": number;
  "广告组合": string;
  "所属广告活动": string;
  "所属广告组": string;
  "曝光量": number;
  "点击量": number;
  "花费": number;
  "广告总销售额": number;
  "广告总订单量": number;
  "直接成交订单量": number;
}

export interface ChangeHistoryItem {
  "操作时间(站点)": string;
  "店铺": string;
  "国家": string;
  "广告类型": string;
  "操作对象": string;
  "对象类型": string;
  "所属广告活动": string;
  "所属广告组": string | null;
  "执行操作": string;
  "操作记录": string;
  "操作时间(北京)": string;
  // Optional fields for flexibility
  "操作人"?: string;
  "操作结果"?: string;
}

export interface OrganicRankingItem {
  "日期": string;
  "ASIN": string;
  "国家": string;
  "关键词": string;
  "词对产品曝光综合贡献": number;
  "自然排名": number | null;
  "SP广告排名": number | null;
  "周搜索量": number | null;
}

export interface BusinessReportItem {
  "日期": string;
  "ASIN": string;
  "国家": string;
  "父ASIN": string;
  "销量": number;
  "订单量": number;
  "平均销售价格": number;
  "实际销售额": number;
  "Sessions-Total": number | string;
  "PV-Total": number | string;
  "广告花费": number;
  "广告销售额": number;
  "广告曝光量": number;
  "广告点击量": number;
  "广告订单量": number;
  "直接成交订单量": number;
}

export interface RawData {
  searchterm_report: SearchTermReportItem[];
  amz_change_history: ChangeHistoryItem[];
  organic_ranking: OrganicRankingItem[];
  business_report: BusinessReportItem[];
}

export interface TrendDataPoint {
  date: string;
  totalSales: number;
  adSales: number;
  organicSales: number;
  acos: number;
  adSpend: number;
  cvr: number; 
}

export interface EventMarker {
  date: string;
  label: string;
  type: 'positive' | 'negative' | 'neutral';
  description?: string;
}

export interface DateRange {
  id: string;
  start: string;
  end: string;
}

export interface AnalysisConfig {
  adjustmentDate: string;
  excludedPeriods: DateRange[];
  targetAcoas: number; // Store Level TACOS Goal
  targetAcos: number;  // Keyword Level Break-even ACOS
  targetCvr: number;
}

export interface StrategicPlanItem {
  title: string;
  description: string;
  type: 'optimization' | 'prevention' | 'expansion';
  expected_impact: string;
  steps: string[];
}

export interface MicroAuditItem {
  term: string;
  impressions: number;
  spend: number;
  acos: number;
  cvr: number;
  status: string;
  rank_change?: number;

  // New fields for polymorphic display
  baseline_orders?: number;
  after_orders?: number;
  baseline_spend?: number; 
  after_spend?: number;    
  baseline_acos?: number;
  after_acos?: number;
  clicks?: number;
  match_type?: string;

  // Granular metrics for "Top 5" style consistency
  baseline_rank?: number | null;
  after_rank?: number | null;
  baseline_cpa?: number;
  after_cpa?: number;
  baseline_cvr?: number;
  after_cvr?: number;
}

export interface KeywordComparisonItem {
  term: string;
  baseline_orders: number;
  after_orders: number;
  baseline_spend: number;
  after_spend: number;
  baseline_cpa: number;
  after_cpa: number;
  baseline_cvr: number;
  after_cvr: number;
  rank_change: number | null;
  baseline_rank?: number | null;
  after_rank?: number | null;
}

export interface ActionLogItem {
  type: string; // e.g., "BID", "STATUS", "KEYWORD"
  description: string;
  count: number;
  source: 'AMZ' | 'ERP';
  examples: string[];
}

export interface ActionLog {
  on_action_date: ActionLogItem[];
  post_action_date: ActionLogItem[];
}

export interface MARSContext {
  context: {
    asin: string;
    baseline_period: string;
    after_period: string;
    baseline_days: number; 
    after_days: number;    
    excluded_dates: string[]; 
  };
  metrics: {
    daily_sales_change: number;
    daily_organic_orders_change: number;
    acoas_change: number; 
    ad_cvr_change: number;

    baseline_sales: number;
    baseline_orders: number;
    baseline_asp: number;
    baseline_acoas: number;
    baseline_organic_pct: number;
    baseline_cvr: number;
    baseline_ctr: number;
    baseline_cpa: number;
    baseline_total_cvr: number;
    baseline_ad_acos: number; // NEW: Standard Ad ACOS

    after_sales: number;
    after_orders: number;
    after_asp: number;
    after_acoas: number;
    after_organic_pct: number;
    after_cvr: number;
    after_ctr: number;
    after_cpa: number;
    after_total_cvr: number;
    after_ad_acos: number; // NEW: Standard Ad ACOS

    baseline_org_orders: number;
    after_org_orders: number;

    target_acoas: number;
    target_acos: number;
    target_cvr: number;
    target_cpa: number; // Added for Micro Audit UI
  };
  trend_data: TrendDataPoint[];
  events: EventMarker[]; 
  diagnosis: {
    logic_alignment: 'Critical Failure' | 'Aligned' | 'Warning';
    flywheel_status: 'Stalled' | 'Spinning' | 'Accelerating';
    motivation: string;
    goal_achieved: boolean;
    conclusion: string;
  };
  action_features: {
    negative_keyword_count: number;
    tos_bid_adjustment: string;
  };
  action_log: ActionLog; 
  micro_audit: {
    collateral_damage: MicroAuditItem[]; 
    new_waste: MicroAuditItem[];
  };
  top_keywords: KeywordComparisonItem[];
  strategic_plan: StrategicPlanItem[];
}