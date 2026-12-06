import { ScamPlaybook } from '../types/scam';

export interface SampleScenario {
  id: string;
  title: string;
  channel: string;
  regionTag: string;
  summary: string;
  transcript: string;
}

export const SAMPLE_SCENARIOS: SampleScenario[] = [
  {
    id: 'sample_vneid_police',
    title: 'Fake Police VNeID Call',
    channel: 'Phone + Zalo Escalation',
    regionTag: 'Vietnam / APAC',
    summary: 'Early-stage impersonation with no links yet — relies on false authority, secrecy, and VNeID synchronization fear.',
    transcript: `[Caller - 09:14]: Hello, is this Nguyen Minh Tuan, CCCD ending in 4821? I am Senior Lieutenant Tran Van Hung from the Ministry of Public Security, Economic Crime Division.
[Target - 09:14]: Yes, speaking. What is this regarding?
[Caller - 09:15]: Your citizen ID was flagged two hours ago in Da Nang for opening a bank account tied to a money laundering ring. Your Level-2 VNeID is currently out of sync and an arrest warrant review is scheduled at 11:00 AM today.
[Target - 09:16]: Wait, I have never been to Da Nang this year! That must be a mistake.
[Caller - 09:17]: I believe you may be a victim of identity theft, which is why I am calling personally to help clear your record before the warrant locks your accounts. Because this is a classified criminal investigation under Article 174, you must move to a quiet room alone and MUST NOT inform family or coworkers, or you will be charged with obstructing justice.
[Caller - 09:18]: Add my official Zalo work account right now so I can send your case file number and guide you through the secure remote verification portal.`,
  },
  {
    id: 'sample_order_boosting',
    title: 'Order-Boosting Task Scam',
    channel: 'Telegram / E-Commerce Recruitment',
    regionTag: 'Vietnam / SEA',
    summary: 'Classic reciprocity trap — pays out two small commissions first before introducing a "combo VIP merchant order" deposit.',
    transcript: `[Recruiter Lin - 14:02]: Hi! Shopee & Lazada Partner Operations is hiring part-time remote order optimizers. Just 20 minutes/day liking partner stores — earn 150,000 VND to 500,000 VND daily, paid straight to your bank.
[Target - 14:05]: Is there any registration fee?
[Recruiter Lin - 14:06]: Zero fees! Let's try Task #1 right now: send me a screenshot after favoriting this store link and I will transfer 50,000 VND immediately so you can verify we are legitimate.
[Target - 14:11]: Done, sent screenshot. Oh wow, I actually received 50,000 VND in my Vietcombank account!
[Recruiter Lin - 14:13]: See? We always pay on time. You've been approved for our Senior Merchant Group on Telegram! For Mission #4, our merchant system requires a temporary 1,200,000 VND prepayment to boost a high-ticket electronics order, and you receive 1,440,000 VND back within 5 minutes. Only 2 slots left in this batch!`,
  },
  {
    id: 'sample_crypto_arbitrage',
    title: 'Crypto Romance / Arbitrage',
    channel: 'WhatsApp / LinkedIn -> Private Chat',
    regionTag: 'APAC / Global',
    summary: 'Long-con grooming over 2 weeks with zero malicious links initially, pivoting into "insider" USDT/gold arbitrage nodes.',
    transcript: `[Alex Chen - Day 11, 21:30]: Good evening! Hope your project presentation went well today. I just finished dinner in Singapore and checked the Asian gold-USDT spread.
[Target - 21:34]: Thanks Alex, it went smoothly! You always seem so calm about markets.
[Alex Chen - 21:36]: Honestly I only trade short liquidity windows my uncle's quantitative desk spots before Tokyo opens. Made 8.4% in 15 minutes tonight. I wouldn't normally share this with anyone because too much volume closes the window.
[Target - 21:39]: 8.4% in 15 minutes? Isn't that risky?
[Alex Chen - 21:41]: Not when you know the institutional settlement window. Listen, don't use your own money yet — just download the institutional node wallet I use so I can show you on a small $200 test position tomorrow night. Once you see the profit withdraw directly to your Binance, you'll understand why I wanted to help you build independence.`,
  },
];

export const SEED_PLAYBOOKS: Omit<ScamPlaybook, 'ownerId' | 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'pb_vneid_fake_police',
    title: 'Fake Police / VNeID Coercion',
    category: 'Government Impersonation',
    region: 'Vietnam / APAC',
    severity: 'CRITICAL',
    summary:
      'Attackers impersonate Ministry of Public Security officers or ward police claiming the victim’s CCCD/VNeID is linked to money laundering or requires urgent Level-2 re-verification.',
    psychologicalTriggers: [
      'False Authority',
      'Fear of Legal Penalty',
      'Isolation',
      'Manufactured Urgency',
    ],
    stages: [
      {
        stageNumber: 1,
        name: 'Hook / Rapport',
        tactic: 'Recites leaked personal identifiers (full name, CCCD digits, address) to establish immediate legitimacy.',
        examplePhrase: 'Are you Nguyen Minh Tuan, citizen ID ending 4821? This is Officer Hung from Economic Crime Division.',
      },
      {
        stageNumber: 2,
        name: 'Trust / Authority',
        tactic: 'Uses legal jargon, fake warrant numbers, or uniformed video call on Zalo to project unquestionable state authority.',
        examplePhrase: 'Your ID was used to open a criminal bank account in Da Nang; an arrest review is scheduled at 11 AM.',
      },
      {
        stageNumber: 3,
        name: 'Fear / Greed Escalation',
        tactic: 'Demands total secrecy under "classified investigation" laws to sever contact with family or colleagues.',
        examplePhrase: 'Move to a private room alone. Telling anyone violates confidentiality law and triggers immediate detention.',
      },
      {
        stageNumber: 4,
        name: 'Extraction',
        tactic: 'Directs victim to install a Trojanized VNeID/Public Service APK or transfer savings to a "safe verification account".',
        examplePhrase: 'Install this official verification APK and complete biometric facial scan so we can clear your record.',
      },
    ],
    redFlags: [
      'Police or prosecutors conducting official summons over phone calls or Zalo video.',
      'Strict orders not to tell family, coworkers, or local ward officers ("classified case").',
      'Requests to install an Android APK outside Google Play or Apple App Store.',
      'Demands to transfer money to a "state verification" or "temporary custody" bank account.',
    ],
    predictedNextMoves: [
      'Move conversation to Zalo video call featuring a staged police office backdrop and fake arrest warrant PDF.',
      'Send a sideloaded .apk file disguised as VNeID or Dich Vu Cong to hijack Accessibility Services and OTPs.',
      'Demand a "proof of clean funds" bank transfer to an account controlled by money mules.',
    ],
    safeCounterScripts: [
      'Vietnamese police never process criminal summons or asset verification via Zalo or phone. I will visit my local ward police station in person.',
      'Please send an official paper summons to my registered address. I am ending this call now.',
      'I do not install third-party apps or verify bank balances over messaging apps. Goodbye.',
    ],
    visibility: 'public',
    isSeed: true,
  },
  {
    id: 'pb_order_boosting_task',
    title: 'E-Commerce Order-Boosting Task Scam',
    category: 'Task & Employment',
    region: 'Vietnam / SEA',
    severity: 'HIGH',
    summary:
      'Fraudsters pose as Shopee, Lazada, or TikTok Shop merchant partners offering effortless daily commissions, paying small initial payouts to hook victims into escalating prepaid "VIP combo" deposits.',
    psychologicalTriggers: [
      'Reciprocity Trap',
      'Sunk Cost Leverage',
      'Manufactured Urgency',
      'Greed / Arbitrage Illusion',
    ],
    stages: [
      {
        stageNumber: 1,
        name: 'Hook / Rapport',
        tactic: 'Offers flexible remote work liking stores or clicking orders with high daily pay and zero upfront fee.',
        examplePhrase: 'Work 20 minutes a day boosting Shopee store rankings and earn 300,000 VND daily—zero registration cost.',
      },
      {
        stageNumber: 2,
        name: 'Trust / Authority',
        tactic: 'Instantly pays 30,000–100,000 VND for the first 1–2 micro-tasks and adds victim to a Telegram group filled with shill bots posting payout screenshots.',
        examplePhrase: 'Payment confirmed! Check your bank app. Welcome to our verified Senior Partner Telegram channel.',
      },
      {
        stageNumber: 3,
        name: 'Fear / Greed Escalation',
        tactic: 'Introduces mandatory "prepaid merchant tasks" with 20% commission and locks funds inside a multi-order combo.',
        examplePhrase: 'Your 1.2M VND order triggered a lucky 3-order VIP combo. Complete Order #2 within 10 minutes or your deposit freezes.',
      },
      {
        stageNumber: 4,
        name: 'Extraction',
        tactic: 'Claims "syntax errors", "credit score drops", or "tax fees" to extract progressively larger recovery deposits.',
        examplePhrase: 'You entered the wrong transfer memo—deposit 18M VND to unlock system verification and withdraw your full balance.',
      },
    ],
    redFlags: [
      'Receiving real small payouts (30k–100k VND) upfront to build false confidence.',
      'Moving recruitment into Telegram groups where dozens of strangers post identical withdrawal screenshots.',
      'Being asked to prepay personal money to unlock earnings or finish a "combo task".',
      'Strict countdown timers ("10 minutes remaining") to prevent rational verification.',
    ],
    predictedNextMoves: [
      'Invite you to a crowded Telegram group with bot accounts celebrating fake withdrawals.',
      'Request an initial small "prepaid merchant mission" (1M–3M VND) that gets trapped in a 3-part combo sequence.',
      'Demand escalating "error correction" or "anti-money-laundering unlock" transfers once your first deposit is sent.',
    ],
    safeCounterScripts: [
      'Legitimate e-commerce platforms never ask workers to prepay personal funds to boost orders. I am exiting this group.',
      'I will verify this hiring program directly on the official Shopee/Lazada Careers portal. Do not contact me again.',
      'Stop messaging me. I do not participate in prepaid commission tasks and am blocking this account.',
    ],
    visibility: 'public',
    isSeed: true,
  },
  {
    id: 'pb_pig_butchering_crypto',
    title: 'Pig Butchering Crypto / Gold Arbitrage',
    category: 'Crypto & Romance',
    region: 'APAC / Global',
    severity: 'CRITICAL',
    summary:
      'Long-horizon emotional or professional grooming over weeks with zero early links, gradually pivoting into "insider" USDT, Forex, or gold arbitrage on a rigged trading app.',
    psychologicalTriggers: [
      'Reciprocity Trap',
      'Greed / Arbitrage Illusion',
      'Isolation',
      'Sunk Cost Leverage',
    ],
    stages: [
      {
        stageNumber: 1,
        name: 'Hook / Rapport',
        tactic: 'Initiates warm, patient daily conversation via wrong-number text, dating app, or LinkedIn without mentioning money.',
        examplePhrase: 'Sorry, I thought this was my colleague’s number! Since fate introduced us, how is your week going?',
      },
      {
        stageNumber: 2,
        name: 'Trust / Authority',
        tactic: 'Builds deep emotional bond while casually mentioning a wealthy mentor or quantitative uncle who shares short arbitrage windows.',
        examplePhrase: 'I just closed a quick 8% gold-USDT spread before Tokyo opened. I never share this publicly.',
      },
      {
        stageNumber: 3,
        name: 'Fear / Greed Escalation',
        tactic: 'Guides victim through a small deposit on a cloned trading UI and permits one small withdrawal to prove liquidity.',
        examplePhrase: 'Start with just $200 so you can withdraw the profit back to Binance tonight and see it with your own eyes.',
      },
      {
        stageNumber: 4,
        name: 'Extraction',
        tactic: 'Urges life savings or loans for a "once-a-year institutional window", then freezes withdrawals behind fake 20% tax/liquidity fees.',
        examplePhrase: 'Your $45,000 balance is ready to withdraw once you wire the 20% cross-border capital gains verification fee.',
      },
    ],
    redFlags: [
      'New online acquaintance quickly shifting to WhatsApp/Telegram and messaging attentively every day.',
      'Guaranteed or predictable short-window returns (5–15% per session) via an "insider" relative.',
      'Directing you to connect a Web3 wallet or transfer USDT to an obscure off-exchange platform.',
      'Allowing one tiny test withdrawal before pushing for a 10x larger principal deposit.',
    ],
    predictedNextMoves: [
      'Send a link or QR code to an unverified trading DApp or sideloaded iOS TestFlight / Android APK exchange.',
      'Encourage a small $100–$500 "proof test" and let you withdraw a fake $40 profit to cement trust.',
      'Pressure you to liquidate savings or borrow funds for an upcoming "exclusive liquidity window".',
    ],
    safeCounterScripts: [
      'I never invest through platforms recommended by online contacts or move crypto off regulated exchanges.',
      'Let’s keep our conversation strictly personal—I do not discuss crypto trading or external investment apps.',
      'Guaranteed arbitrage returns are a classic fraud signature. I am ending contact and blocking this number.',
    ],
    visibility: 'public',
    isSeed: true,
  },
  {
    id: 'pb_ceo_wire_bec',
    title: 'Urgent CEO Wire Fraud / BEC',
    category: 'Enterprise BEC',
    region: 'APAC / Enterprise',
    severity: 'HIGH',
    summary:
      'Business Email Compromise impersonating an executive or finance director via lookalike domains or compromised chat accounts to rush a confidential vendor transfer outside normal approval controls.',
    psychologicalTriggers: [
      'False Authority',
      'Manufactured Urgency',
      'Isolation',
      'Secrecy Enforcement',
    ],
    stages: [
      {
        stageNumber: 1,
        name: 'Hook / Rapport',
        tactic: 'Sends a terse message checking availability while claiming to be stuck in a board meeting or airport lounge.',
        examplePhrase: 'Are you at your desk right now? I am boarding a flight to Singapore and need a quick favor.',
      },
      {
        stageNumber: 2,
        name: 'Trust / Authority',
        tactic: 'Uses spoofed executive display name, signature block, or newly hijacked Zalo/Teams profile.',
        examplePhrase: 'This is a confidential M&A retainer our legal counsel must clear before 4 PM banking cutoff.',
      },
      {
        stageNumber: 3,
        name: 'Fear / Greed Escalation',
        tactic: 'Forbids contacting Finance/CFO or calling directly due to a "non-disclosure agreement".',
        examplePhrase: 'Do not CC Accounting or call me during the board session—handle this quietly and I will sign the PO tonight.',
      },
      {
        stageNumber: 4,
        name: 'Extraction',
        tactic: 'Supplies updated offshore/domestic mule IBAN or urgent invoice bank change demanding immediate wire release.',
        examplePhrase: 'Wire 240,000,000 VND to this newly designated escrow account and send me the swift receipt immediately.',
      },
    ],
    redFlags: [
      'Executive requesting bypass of standard dual-approval or procurement workflows.',
      'Claims of being unreachable by voice call ("in a confidential board meeting / on a flight").',
      'Lookalike sender domain (e.g., company-vn.co instead of company.vn) or unsolicited personal chat account.',
      'Artificial confidentiality ("NDA—do not loop in the CFO") combined with a hard banking cutoff.',
    ],
    predictedNextMoves: [
      'Send a doctored PDF invoice with newly altered beneficiary bank account details.',
      'Escalate tone to imply career consequences or a collapsed client deal if the wire misses the 4 PM cutoff.',
      'Push for immediate screenshot proof of wire initiation before you can perform out-of-band callback.',
    ],
    safeCounterScripts: [
      'Per company treasury policy, all bank changes and urgent wires require voice callback verification on our internal directory number.',
      'I cannot bypass dual-signoff controls via email or chat. I am routing this through our CFO and official ERP workflow.',
      'Calling your verified company extension now to confirm before any payment is queued.',
    ],
    visibility: 'public',
    isSeed: true,
  },
  {
    id: 'pb_fake_bank_freeze',
    title: 'Fake Bank Account Freeze Alert',
    category: 'Financial & Banking',
    region: 'Vietnam / APAC',
    severity: 'HIGH',
    summary:
      'Spoofed bank brandname SMS or support calls warning of unauthorized overseas card charges, annual fee auto-debits, or biometric KYC expiration requiring immediate OTP/login confirmation.',
    psychologicalTriggers: [
      'Manufactured Urgency',
      'False Authority',
      'Fear of Legal Penalty',
    ],
    stages: [
      {
        stageNumber: 1,
        name: 'Hook / Rapport',
        tactic: 'Sends fake SMS or call claiming a 4,800,000 VND credit fee or suspicious overseas transfer is about to settle.',
        examplePhrase: 'Vietcombank Alert: Your card was charged 4,800,000 VND in London. Cancel within 15 minutes to prevent settlement.',
      },
      {
        stageNumber: 2,
        name: 'Trust / Authority',
        tactic: 'Connects victim to a polished "Card Fraud Specialist" who cites partial card digits or bank branch names.',
        examplePhrase: 'I am Linh from Card Security Center. I can reverse the charge immediately if we sync your Smart OTP token.',
      },
      {
        stageNumber: 3,
        name: 'Fear / Greed Escalation',
        tactic: 'Creates panic that the account will lock permanently or incur automatic debt within 5 minutes.',
        examplePhrase: 'The transaction clears in 3 minutes—stay on the line and read the cancellation code immediately.',
      },
      {
        stageNumber: 4,
        name: 'Extraction',
        tactic: 'Harvests Smart OTP, CVV, e-banking password, or lures victim into a cloned web portal to drain balances.',
        examplePhrase: 'Read me the 6-digit SMS cancellation OTP now so the reversal completes.',
      },
    ],
    redFlags: [
      'Any "bank officer" asking for SMS OTP, Smart OTP PIN, CVV, or e-banking password.',
      'SMS containing shortened or misspelled banking domains (.xyz, .top, -vn.online).',
      'Countdown pressure demanding immediate cancellation before an invented fee posts.',
      'Requests to share your screen or install remote support tools to "cancel a credit card".',
    ],
    predictedNextMoves: [
      'Send a phishing URL mimicking your bank’s login screen to capture credentials and Smart OTP.',
      'Ask you to read aloud a 6-digit "refund/cancellation code" which is actually a wire authorization OTP.',
      'Request your card’s 16 digits + expiry + CVV to "disable auto-renewal".',
    ],
    safeCounterScripts: [
      'Banks never ask for OTP codes or passwords to cancel a transaction. I am hanging up and calling the official hotline on the back of my card.',
      'I will check my official banking mobile app directly—do not send me links or request verification codes.',
      'This interaction matches a known bank impersonation script. Ending call immediately.',
    ],
    visibility: 'public',
    isSeed: true,
  },
  {
    id: 'pb_utility_disconnection',
    title: 'Utility Bill Disconnection Threat',
    category: 'Utility & Billing',
    region: 'Vietnam / APAC',
    severity: 'MEDIUM',
    summary:
      'Impersonators posing as EVN Electricity or Water Utility billing staff threaten imminent power shutoff within 2 hours due to an "unrecorded payment" and steer victims to fake billing apps.',
    psychologicalTriggers: [
      'Manufactured Urgency',
      'False Authority',
      'Isolation',
    ],
    stages: [
      {
        stageNumber: 1,
        name: 'Hook / Rapport',
        tactic: 'Calls during work hours citing overdue electricity or water invoice even if the victim already paid.',
        examplePhrase: 'This is EVN Customer Billing. Our system shows two unpaid power invoices for your meter.',
      },
      {
        stageNumber: 2,
        name: 'Trust / Authority',
        tactic: 'Quotes street district or customer code format and transfers call to a fake "Technical Dispatch Supervisor".',
        examplePhrase: 'Our field technician is scheduled to cut power to your residence in 2 hours unless cleared.',
      },
      {
        stageNumber: 3,
        name: 'Fear / Greed Escalation',
        tactic: 'Exploits disruption fear (home appliances, elderly parents, work-from-home) to rush immediate action.',
        examplePhrase: 'Once disconnected, reconnection takes 72 hours and incurs a penalty—let’s sync your receipt on Zalo right now.',
      },
      {
        stageNumber: 4,
        name: 'Extraction',
        tactic: 'Sends a malicious fake EVN APK or demands direct transfer to an individual bank account.',
        examplePhrase: 'Download the EVN Customer Care APK from this link and link your bank account to stop the shutoff.',
      },
    ],
    redFlags: [
      'Threatening electricity or water cutoff within 2 hours via a personal mobile phone number.',
      'Asking you to connect on Zalo to send receipts or install a billing APK.',
      'Requesting utility payment to a personal individual name instead of official EVN bill-pay in banking apps.',
      'Refusing to let you verify via the official EVN Customer Care hotline or official app.',
    ],
    predictedNextMoves: [
      'Ask you to add a "billing technician" on Zalo so they can send a fake disconnection notice image.',
      'Send an Android APK disguised as the EVN CSKH app that steals SMS OTPs and banking credentials.',
      'Demand an urgent bank transfer to a personal account claiming the official payment portal is down.',
    ],
    safeCounterScripts: [
      'I check and pay all utility bills exclusively through my official banking app and EVN hotline. Goodbye.',
      'EVN does not process emergency bill disputes over personal Zalo accounts or APK links. Ending this call.',
      'I will call the official utility customer service number directly to verify my meter status.',
    ],
    visibility: 'public',
    isSeed: true,
  },
  {
    id: 'pb_deepfake_relative_emergency',
    title: 'Deepfake Relative Emergency',
    category: 'Deepfake & Family',
    region: 'APAC / Global',
    severity: 'CRITICAL',
    summary:
      'Hijacked social media accounts paired with 5–10 second AI face-swapped or voice-cloned video calls simulating a relative or close friend in an urgent hospital or business emergency.',
    psychologicalTriggers: [
      'Manufactured Urgency',
      'False Authority',
      'Isolation',
      'Reciprocity Trap',
    ],
    stages: [
      {
        stageNumber: 1,
        name: 'Hook / Rapport',
        tactic: 'Messages from a compromised Facebook Messenger or Zalo account of a real family member or close friend.',
        examplePhrase: 'Hey, are you free? Do you have mobile banking handy right now? Need a huge quick favor.',
      },
      {
        stageNumber: 2,
        name: 'Trust / Authority',
        tactic: 'Places a brief, blurry 5-second deepfake video call with choppy audio to "prove" identity before abruptly dropping.',
        examplePhrase: '[4-second grainy video call drops] Signal is terrible here at the clinic—can you hear me? Just text me!',
      },
      {
        stageNumber: 3,
        name: 'Fear / Greed Escalation',
        tactic: 'Claims an urgent surgery deposit, traffic accident settlement, or expired transfer limit requiring immediate cash.',
        examplePhrase: 'My banking app locked out and the hospital won’t admit Mom until we transfer 35M VND in 10 minutes!',
      },
      {
        stageNumber: 4,
        name: 'Extraction',
        tactic: 'Provides a third-party "doctor", "supplier", or "friend’s" bank account and urges an instant Napas 24/7 transfer.',
        examplePhrase: 'Transfer straight to the clinic cashier account under Tran Van B—I’ll pay you back tonight I swear!',
      },
    ],
    redFlags: [
      'A relative’s account asking for an urgent transfer to a bank account under a completely different person’s name.',
      'Suspiciously brief (<10s), blurry, or lagged video call that cuts off the moment you ask a natural question.',
      'Refusing a normal cellular phone call to their known SIM number.',
      'Unnatural phrasing, missing family nicknames, or intense 5-minute countdown pressure.',
    ],
    predictedNextMoves: [
      'Drop the video call after 4–6 seconds blaming poor reception before you can ask a live verification question.',
      'Send a third-party beneficiary bank account number claiming their own account hit daily limits.',
      'Follow up with rapid panic messages ("Did you send it yet? They’re waiting!") to override skepticism.',
    ],
    safeCounterScripts: [
      'I am calling your regular phone number right now to speak directly before sending any money.',
      'Quick family check: what was the name of our childhood dog / where did we have Tet dinner last year? No transfer until you answer by voice.',
      'I never wire money to a different account name based on chat messages alone. Calling another family member to confirm.',
    ],
    visibility: 'public',
    isSeed: true,
  },
  {
    id: 'pb_malicious_apk_tax_gov',
    title: 'Malicious APK Tax / GOV App Trap',
    category: 'Malicious App & APK',
    region: 'Vietnam / APAC',
    severity: 'CRITICAL',
    summary:
      'Scammers impersonate General Department of Taxation (eTax Mobile) or business licensing officers instructing SME owners or individuals to install a fake Android .apk with Accessibility Services enabled.',
    psychologicalTriggers: [
      'False Authority',
      'Manufactured Urgency',
      'Fear of Legal Penalty',
    ],
    stages: [
      {
        stageNumber: 1,
        name: 'Hook / Rapport',
        tactic: 'Contacts taxpayer or SME accountant citing a real business registration name and upcoming VAT/PIT refund or audit deadline.',
        examplePhrase: 'Hello from District Tax Department. Your company qualifies for an automatic VAT refund / must update eTax records today.',
      },
      {
        stageNumber: 2,
        name: 'Trust / Authority',
        tactic: 'Sends a realistic government-branded PDF notice on Zalo with official-looking red stamp and circular numbers.',
        examplePhrase: 'Failure to sync your eTax Mobile profile before 17:00 triggers administrative tax penalties and invoice suspension.',
      },
      {
        stageNumber: 3,
        name: 'Fear / Greed Escalation',
        tactic: 'Claims the official Google Play app is "under maintenance" and offers a direct "priority server download link".',
        examplePhrase: 'The Play Store version has an error—download the official patch directly from gdt-gov-vn[.]info right now.',
      },
      {
        stageNumber: 4,
        name: 'Extraction',
        tactic: 'Walks victim through enabling "Install Unknown Apps" and "Accessibility Service", allowing silent screen blackouts and banking app takeover.',
        examplePhrase: 'Tap Allow Accessibility Permission and log into your banking app to verify your tax refund account.',
      },
    ],
    redFlags: [
      'Directing you to download a .apk file from a web browser or Zalo instead of official Google Play / App Store.',
      'Asking you to grant Android Accessibility Services or "Install Unknown Apps" permissions.',
      'Non-.gov.vn domains imitating tax agencies (e.g., gdt-vn.com, thue-gov.info).',
      'Instructing you to perform facial biometric verification or keep your phone unlocked while plugged in.',
    ],
    predictedNextMoves: [
      'Send a lookalike domain link hosting a malicious Android .apk file disguised as eTax Mobile or Dich Vu Cong.',
      'Guide you step-by-step on Zalo to bypass Android Play Protect and enable Accessibility Service permissions.',
      'Silently lock your screen overlay at night while draining linked bank accounts via intercepted OTPs and biometrics.',
    ],
    safeCounterScripts: [
      'I only download government and tax applications directly from the official Google Play Store or Apple App Store.',
      'Please send official tax notices to our registered business tax portal (thuedientu.gdt.gov.vn). I will not install external APK files.',
      'I am verifying this notice directly with our District Tax Office hotline and ending this chat.',
    ],
    visibility: 'public',
    isSeed: true,
  },
];
