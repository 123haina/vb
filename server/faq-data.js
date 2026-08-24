import { v4 as uuidv4 } from 'uuid';
import * as db from './db.js';
var now = function () { return new Date().toISOString(); };
// FAQ 种子数据
var SEED_FAQS = [
    // 退款相关
    {
        category: '退款',
        question: '如何申请退款？',
        answer: '您可以通过以下步骤申请退款：1. 登录您的账户；2. 进入"我的订单"页面；3. 找到需要退款的订单，点击"申请退款"按钮；4. 选择退款原因并填写说明；5. 提交申请后，我们将在1-3个工作日内审核处理。退款金额将原路返回至您的支付账户。',
        keywords: '退款,退钱,退货,返还',
    },
    {
        category: '退款',
        question: '退款需要多长时间到账？',
        answer: '退款到账时间取决于您的支付方式：\n- 支付宝/微信支付：1-3个工作日\n- 银行卡：3-7个工作日\n- 信用卡：7-15个工作日\n如果超过上述时间仍未到账，请联系客服查询退款进度。',
        keywords: '退款到账,退款时间,退款多久',
    },
    {
        category: '退款',
        question: '哪些情况可以申请退款？',
        answer: '以下情况可以申请退款：\n1. 商品存在质量问题\n2. 商品与描述不符\n3. 7天内无理由退货（商品需保持原包装）\n4. 未发货订单可随时取消\n5. 虚拟商品未使用可申请退款\n注意：定制商品、贴身衣物等不支持无理由退货。',
        keywords: '退款条件,退款政策,能否退款',
    },
    // 订单查询
    {
        category: '查询订单',
        question: '如何查询我的订单状态？',
        answer: '您可以通过以下方式查询订单状态：\n1. 登录账户 → "我的订单"页面查看所有订单\n2. 在订单详情页可查看物流信息\n3. 已发货订单可点击"查看物流"追踪配送进度\n4. 也可通过短信通知了解订单状态变化\n订单状态包括：待付款、待发货、已发货、已签收、已完成。',
        keywords: '订单状态,查询订单,物流,快递',
    },
    {
        category: '查询订单',
        question: '订单一般多久发货？',
        answer: '发货时间说明：\n- 现货商品：付款后24小时内发货\n- 预售商品：按照商品页面标注的发货时间发货\n- 定制商品：7-15个工作日发货\n- 大促期间可能延迟1-2天\n发货后您将收到短信和站内信通知，可在订单详情页查看物流单号。',
        keywords: '发货时间,什么时候发货,发货',
    },
    {
        category: '查询订单',
        question: '可以修改收货地址吗？',
        answer: '修改收货地址规则：\n1. 未发货订单：可自行在订单详情页修改地址\n2. 已发货订单：无法修改，建议联系快递公司改派\n3. 部分商品支持修改一次地址\n如遇特殊情况，请联系人工客服协助处理。',
        keywords: '修改地址,改地址,收货地址',
    },
    // 技术支持
    {
        category: '技术支持',
        question: '忘记密码怎么办？',
        answer: '找回密码步骤：\n1. 点击登录页面的"忘记密码"\n2. 输入注册手机号/邮箱\n3. 获取验证码并验证身份\n4. 设置新密码（8-20位，需包含字母和数字）\n5. 使用新密码登录\n如无法接收验证码，请联系人工客服进行身份验证后重置密码。',
        keywords: '忘记密码,找回密码,重置密码,密码',
    },
    {
        category: '技术支持',
        question: 'APP无法登录怎么办？',
        answer: 'APP登录问题排查：\n1. 检查网络连接是否正常\n2. 确认账号密码输入正确\n3. 清除APP缓存：设置 → 应用管理 → 清除缓存\n4. 更新APP到最新版本\n5. 尝试切换网络（WiFi/4G）\n6. 如仍无法登录，尝试卸载重装APP\n如问题持续，请联系技术支持。',
        keywords: '无法登录,登录不了,登录失败,APP',
    },
    {
        category: '技术支持',
        question: '如何绑定/更换手机号？',
        answer: '绑定/更换手机号：\n1. 登录账户 → "设置" → "账号安全"\n2. 点击"更换手机号"\n3. 验证当前手机号（接收验证码）\n4. 输入新手机号并验证\n5. 更换成功\n如无法接收旧手机号验证码，需联系人工客服进行身份验证后更换。',
        keywords: '绑定手机,更换手机号,改手机号',
    },
    // 通用
    {
        category: '通用咨询',
        question: '客服工作时间是什么时候？',
        answer: '客服工作时间：\n- 在线客服：每天 9:00-22:00\n- 电话客服：每天 9:00-18:00\n- 人工客服热线：400-XXX-XXXX\n非工作时间可通过智能客服留言，我们将在工作时间优先处理。',
        keywords: '工作时间,客服时间,营业时间',
    },
    {
        category: '通用咨询',
        question: '如何成为会员？有什么权益？',
        answer: '会员体系说明：\n注册即成为普通会员，消费累计可升级：\n- 铜牌会员：累计消费500元，享98折\n- 银牌会员：累计消费2000元，享95折 + 生日礼\n- 金牌会员：累计消费5000元，享9折 + 专属客服 + 免费退换货\n- 钻石会员：累计消费10000元，享88折 + 全部权益\n会员等级每月更新一次。',
        keywords: '会员,等级,权益,VIP',
    },
];
export function seedFaqData() {
    var existing = db.getAllFaqs();
    if (existing.length > 0)
        return;
    console.log('[FAQ] Seeding FAQ knowledge base...');
    for (var _i = 0, SEED_FAQS_1 = SEED_FAQS; _i < SEED_FAQS_1.length; _i++) {
        var faq = SEED_FAQS_1[_i];
        db.createFaq({
            id: uuidv4(),
            category: faq.category,
            question: faq.question,
            answer: faq.answer,
            keywords: faq.keywords,
            created_at: now(),
            updated_at: now(),
        });
    }
    console.log("[FAQ] Seeded ".concat(SEED_FAQS.length, " FAQ items"));
}
