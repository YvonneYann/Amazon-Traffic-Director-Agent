
import { GoogleGenAI, Type } from "@google/genai";
import { MARSContext, StrategicPlanItem } from '../types';

export const generateStrategicNarrative = async (data: MARSContext): Promise<{ narrative: string; strategic_plan: StrategicPlanItem[] }> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  // Convert Action Log to readable string for AI
  const onDateLog = data.action_log.on_action_date.map(x => `- ${x.description} x${x.count} (Example: ${x.examples[0]})`).join('\n');
  const postDateLog = data.action_log.post_action_date.map(x => `- ${x.description} x${x.count}`).join('\n');
  
  // Extract Top Keywords context for COSMO analysis
  const topKwContext = data.top_keywords.map(k => 
    `${k.term} (Rank: ${k.baseline_rank?.toFixed(0)}->${k.after_rank?.toFixed(0)}, CVR: ${(k.after_cvr*100).toFixed(1)}%)`
  ).join('; ');

  const systemPrompt = `
你现在是 **Amazon Hybrid Brain (A9 + COSMO) 首席架构师**。
你的核心职责是结合 **A9 算法（行为权重）** 和 **COSMO 模型（意图图谱）**，诊断父体 (Parent ASIN) 的流量健康度。

**数据输入上下文**:
1. **变更日操作**:
   ${onDateLog || '无明显记录'}
2. **后续调整**:
   ${postDateLog || '无后续操作'}
3. **核心词表现**: ${topKwContext}
4. **整体趋势**: 销售额变动 ${(data.metrics.daily_sales_change*100).toFixed(1)}%, 自然单占比变动 ${(data.metrics.daily_organic_orders_change*100).toFixed(1)}%。

**双核思维模型 (Dual-Engine Framework)**:

**1. A9 引擎 (Performance Layer - 行为层)**:
   - **核心逻辑**: "只要销量跌了，排名权重就会流失。"
   - **关注指标**: 点击率(CTR)、转化率(CVR)、销售速率(Velocity)、历史销量权重。
   - **诊断视角**: 运营操作是否切断了高权重流量入口？是否破坏了点击-转化闭环？

**2. COSMO 引擎 (Semantic & Intent Layer - 意图层)**:
   - **核心逻辑**: "用户搜索这个词是为了解决什么具体困难？我们的产品属性 (Attributes) 是否在语义上完美匹配该需求？"
   - **关注指标**: **用户意图 (User Intent)**、**常识图谱 (Knowledge Graph)**、**属性对齐 (Attribute Alignment)**。
   - **诊断视角**: 
     - **意图错配 (Intent Mismatch)**: 比如用户搜 "Camping Chair" (场景:户外/便携)，我们投了 "Office Chair" (场景:室内/舒适)，即使出价再高，COSMO 也会判定不相关而限制曝光。
     - **属性鸿沟 (Attribute Gap)**: 转化率低可能不是价格问题，而是产品 Listing 缺少用户潜意识里的必要属性关键词 (如搜 "Heavy Duty" 但文案未强调 "承重/耐用")。
     - **多轮交互 (Multi-turn)**: 思考用户搜索该词后的下一步潜在需求。

**任务要求**:
1. **深度诊断 (Diagnosis)**: 
   - 必须包含 **A9** (流量/转化) 和 **COSMO** (意图/语义) 两个维度的分析。
   - 使用 Markdown 格式。
   - 必须分析操作记录与结果的因果关系。
   - *COSMO 特有要求*: 如果发现转化率低或流量下滑，尝试分析是否是**搜索词与产品属性的语义鸿沟**导致的。

2. **战略行动计划 (Strategic Plan)**: 
   - 生成 3-4 条建议。
   - **Action Type 分类要求**:
     - **optimization**: A9 层面的修补（竞价、预算、词表清洗）。
     - **prevention**: 止血操作（回滚、防御性出价）。
     - **expansion**: **COSMO 层面的进攻**（针对意图挖掘新词、修改 Listing 埋入 COSMO 偏好的属性词、建立语义护城河）。

**输出风格**: 
- 像亚马逊高级算法工程师一样思考。
- 严厉、直接、数据驱动。
- 涉及到 COSMO 分析时，使用诸如“意图图谱”、“语义对齐”、“属性锚点”、“场景匹配”等专业术语。
- 以中文表达为主。

**Plan Item 格式**:
- **Title**: 动词开头 (e.g., "重构语义属性", "防御核心流量").
- **Description**: 解释该动作如何满足 A9 或 COSMO 算法要求。
- **Expected Impact**: 量化预期。
- **Steps**: 具体操作。
`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: JSON.stringify(data),
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.5, // Slightly higher for semantic reasoning
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            narrative: { type: Type.STRING, description: "Hybrid A9/COSMO diagnosis in markdown." },
            strategic_plan: {
              type: Type.ARRAY,
              description: "Strategic actions.",
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  type: { type: Type.STRING, enum: ["optimization", "prevention", "expansion"] },
                  expected_impact: { type: Type.STRING },
                  steps: { type: Type.ARRAY, items: { type: Type.STRING } }
                },
                required: ["title", "description", "type", "expected_impact", "steps"]
              }
            }
          },
          required: ["narrative", "strategic_plan"]
        }
      },
    });
    
    if (response.text) return JSON.parse(response.text);
    throw new Error("Empty AI response");

  } catch (error) {
    console.error("AI Generation Error:", error);
    
    // Fallback Logic
    return {
        narrative: `### ⚠️ AI 脑连接断开 (Local Logic Mode)\n\n由于无法连接 COSMO 语义中心，仅提供基础数据诊断。\n\n* **A9 状态**: 销售额变化 ${(data.metrics.daily_sales_change * 100).toFixed(1)}%。\n* **COSMO 状态**: 无法解析语义意图。`,
        strategic_plan: [
            { 
              title: "基础 A9 防御 (Basic Defense)", 
              description: "维持基础销售速率，防止权重进一步流失。", 
              type: "prevention",
              expected_impact: "稳定排名",
              steps: ["检查近日操作记录", "恢复高转化词出价"]
            }
        ]
    };
  }
};
