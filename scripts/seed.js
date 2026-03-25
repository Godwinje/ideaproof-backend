/**
 * scripts/seed.js
 * Run with:  node scripts/seed.js
 *
 * Inserts 8 test users, 11 ideas, 23 comments, and sample notifications
 * into the SQLite database. Safe to run multiple times — skips existing records.
 */

require('dotenv').config();
const bcrypt = require('bcryptjs');
const db     = require('../db/database');

const HASH = bcrypt.hashSync('password123', 10); // shared password for all seed accounts

/* ── Users ─────────────────────────────────────────────────────────── */
const users = [
  { id:'u1', name:'Arjun Mehta',  username:'arjunmehta', email:'arjun@ideaproof.dev',  bio:'Software engineer turned founder.',          initials:'AM', plan:'free' },
  { id:'u2', name:'Priya Nair',   username:'priyanair',  email:'priya@ideaproof.dev',  bio:'Product designer & health-tech enthusiast.', initials:'PN', plan:'pro'  },
  { id:'u3', name:'Ravi Sharma',  username:'ravisharma', email:'ravi@ideaproof.dev',   bio:"EdTech builder. Ex-Byju's.",                 initials:'RS', plan:'free' },
  { id:'u4', name:'Meera Iyer',   username:'meeraiyer',  email:'meera@ideaproof.dev',  bio:'FinTech founder. 3× exited.',                initials:'MI', plan:'free' },
  { id:'u5', name:'Kavya Reddy',  username:'kavyareddy', email:'kavya@ideaproof.dev',  bio:'Sustainability advocate & indie hacker.',    initials:'KR', plan:'free' },
  { id:'u6', name:'Kiran Das',    username:'kirandas',   email:'kiran@ideaproof.dev',  bio:'HR tech builder & angel investor.',          initials:'KD', plan:'pro'  },
  { id:'u7', name:'Aditya Bose',  username:'adityabose', email:'aditya@ideaproof.dev', bio:'AI/ML researcher, ex-Google Brain.',         initials:'AB', plan:'pro'  },
  { id:'u8', name:'Nisha Patel',  username:'nishapatel', email:'nisha@ideaproof.dev',  bio:'Legal-tech founder. Bar-certified lawyer.',  initials:'NP', plan:'free' },
];

/* ── Ideas ─────────────────────────────────────────────────────────── */
const ideas = [
  { id:'i1',  title:'IdeaProof – Validation SaaS',           problem:'42% of startups fail because founders build without validating market demand first.',  category:'SaaS',       target_market:'B2B',    target_audience:'Early-stage startup founders, indie hackers',            competitors:'ValidatorAI, FounderPal, IdeaCheck.io',   is_public:1, status:'validated',   author_id:'u1', submitted_days:12, votes:142, score:84, ai_score:76, sentiment_score:80, community_score:88, score_label:'High market fit',   vote_trend:JSON.stringify([2,3,1,4,5,3,6,8,7,9,11,10,12,14,13,15,16,14,18,17,19,21,20,22,24,23,25,27,26,28]) },
  { id:'i2',  title:'MediTrack – Patient Health Logger',      problem:'Patients forget medication schedules and doctors lack real-time adherence data.',       category:'HealthTech', target_market:'B2C',    target_audience:'Chronic illness patients, caregivers',                   competitors:'MyFitnessPal, Medisafe',                  is_public:1, status:'in-review',   author_id:'u2', submitted_days:5,  votes:87,  score:71, ai_score:68, sentiment_score:74, community_score:72, score_label:'Medium market fit', vote_trend:JSON.stringify([1,2,3,2,4,5,4,6,7,6,8,9,8,10,11,10,12,11,13,14,13,15,14,16,15,17,16,18,17,19]) },
  { id:'i3',  title:'LearnFlow – Adaptive EdTech Platform',   problem:'Students disengage from one-size-fits-all online courses lacking personalization.',     category:'EdTech',     target_market:'B2C',    target_audience:'University students, self-learners',                     competitors:'Coursera, Duolingo, Khan Academy',        is_public:1, status:'trending',    author_id:'u3', submitted_days:3,  votes:203, score:91, ai_score:89, sentiment_score:92, community_score:93, score_label:'High market fit',   vote_trend:JSON.stringify([5,8,10,12,15,14,18,20,22,21,25,28,27,30,32,31,35,38,37,40,42,41,45,48,47,50,52,51,55,58]) },
  { id:'i4',  title:'FinSplit – Bill Splitting for Teams',    problem:'Small teams and roommates struggle tracking shared expenses fairly.',                   category:'FinTech',    target_market:'B2C',    target_audience:'Roommates, small teams, travel groups',                  competitors:'Splitwise, Venmo',                        is_public:1, status:'needs-work',  author_id:'u4', submitted_days:8,  votes:34,  score:45, ai_score:42, sentiment_score:48, community_score:46, score_label:'Low market fit',    vote_trend:JSON.stringify([1,1,2,1,2,3,2,3,3,4,3,4,4,5,4,5,5,6,5,6,6,7,6,7,7,8,7,8,8,9]) },
  { id:'i5',  title:'GreenCart – Sustainable Grocery App',   problem:"Shoppers want eco-friendly alternatives but can't quickly identify them in-store.",     category:'Other',      target_market:'B2C',    target_audience:'Eco-conscious millennials, urban shoppers',              competitors:'Instacart, Thrive Market',                is_public:1, status:'in-review',   author_id:'u5', submitted_days:6,  votes:61,  score:63, ai_score:60, sentiment_score:65, community_score:64, score_label:'Medium market fit', vote_trend:JSON.stringify([2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13,14,14,15,15,16,16,17]) },
  { id:'i6',  title:'HireLoop – Async Video Interviews',     problem:'Recruiters waste hours on phone screens that could be async video Q&A.',               category:'SaaS',       target_market:'B2B',    target_audience:'HR teams, startup recruiters',                          competitors:'HireVue, Loom, Spark Hire',               is_public:1, status:'validated',   author_id:'u6', submitted_days:15, votes:118, score:78, ai_score:75, sentiment_score:79, community_score:81, score_label:'High market fit',   vote_trend:JSON.stringify([3,4,5,6,7,6,8,9,10,11,10,12,13,14,13,15,16,15,17,18,17,19,20,19,21,22,21,23,24,23]) },
  { id:'i7',  title:'DocuMind – AI Contract Reviewer',       problem:'SMBs sign contracts without legal review, exposing them to costly liability clauses.',  category:'SaaS',       target_market:'B2B',    target_audience:'Small business owners, freelancers, startup founders',   competitors:'Ironclad, ContractSafe, LexCheck',        is_public:1, status:'trending',    author_id:'u7', submitted_days:2,  votes:189, score:88, ai_score:91, sentiment_score:87, community_score:85, score_label:'High market fit',   vote_trend:JSON.stringify([10,15,18,22,25,28,30,35,38,40,42,45,48,50,52,55,58,60,62,65,68,70,72,75,78,80,82,85,88,90]) },
  { id:'i8',  title:'NomadDesk – Remote Work Space Finder',  problem:"Remote workers can't reliably find quality co-working spaces when travelling.",        category:'Other',      target_market:'B2C',    target_audience:'Digital nomads, remote workers, freelancers',            competitors:'Coworker.com, WorkFrom, Café Finder',     is_public:1, status:'in-review',   author_id:'u5', submitted_days:4,  votes:74,  score:67, ai_score:65, sentiment_score:70, community_score:66, score_label:'Medium market fit', vote_trend:JSON.stringify([2,4,5,7,8,10,11,12,14,15,16,17,18,19,20,21,22,23,24,25,25,26,27,28,29,29,30,31,32,33]) },
  { id:'i9',  title:'LegalBot – AI Legal Q&A for Startups', problem:"Early-stage founders can't afford lawyers but face legal questions daily.",             category:'SaaS',       target_market:'B2B',    target_audience:'Pre-seed & seed-stage founders, solopreneurs',           competitors:'DoNotPay, Clerky, Stripe Atlas',           is_public:1, status:'validated',   author_id:'u8', submitted_days:10, votes:156, score:82, ai_score:84, sentiment_score:81, community_score:80, score_label:'High market fit',   vote_trend:JSON.stringify([5,7,8,10,12,14,15,17,18,20,21,22,24,25,26,28,29,30,31,33,34,35,37,38,39,41,42,43,45,46]) },
  { id:'i10', title:'FitBuddy – AI Personal Trainer App',   problem:'Most people abandon gym memberships because they lack accountability and guidance.',    category:'HealthTech', target_market:'B2C',    target_audience:'Fitness beginners, busy professionals aged 25-40',       competitors:'Future, Freeletics, Nike Training Club',  is_public:1, status:'needs-work',  author_id:'u2', submitted_days:9,  votes:42,  score:52, ai_score:49, sentiment_score:54, community_score:53, score_label:'Low market fit',    vote_trend:JSON.stringify([2,2,3,3,3,4,4,5,5,5,6,6,6,7,7,7,8,8,9,9,9,10,10,10,11,11,12,12,12,13]) },
  { id:'i11', title:'SkillBridge – Micro-internship Platform',problem:'Students struggle to get real work experience. SMBs struggle to find affordable skilled help.', category:'EdTech', target_market:'B2B2C', target_audience:'College students, small businesses, hiring managers', competitors:'Parker Dewey, Forage, LinkedIn',          is_public:1, status:'in-review',   author_id:'u3', submitted_days:7,  votes:95,  score:73, ai_score:71, sentiment_score:75, community_score:74, score_label:'Medium market fit', vote_trend:JSON.stringify([3,5,6,8,10,12,13,15,16,17,18,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38]) },
];

/* ── Comments ──────────────────────────────────────────────────────── */
const comments = [
  { id:'c1',  idea_id:'i1',  author_id:'u3', text:"Love the community voting angle — no other tool does this.",                                 upvotes:21, border_color:'border-[#534AB7]' },
  { id:'c2',  idea_id:'i1',  author_id:'u2', text:"Would pay $29/month today. Please add team collaboration.",                                   upvotes:3,  border_color:'border-[#00B341]' },
  { id:'c3',  idea_id:'i1',  author_id:'u7', text:"Concerned about fake votes — needs verified founder accounts.",                               upvotes:5,  border_color:'border-[#E8A117]' },
  { id:'c4',  idea_id:'i2',  author_id:'u6', text:"This would be a game changer for managing my mother's medications.",                          upvotes:12, border_color:'border-[#534AB7]' },
  { id:'c5',  idea_id:'i2',  author_id:'u4', text:"The market is crowded but adherence tracking is genuinely underserved.",                      upvotes:8,  border_color:'border-[#00B341]' },
  { id:'c6',  idea_id:'i3',  author_id:'u7', text:"Finally an adaptive platform that could challenge Coursera's dominance.",                     upvotes:34, border_color:'border-[#534AB7]' },
  { id:'c7',  idea_id:'i3',  author_id:'u8', text:"The personalization angle is key — current platforms are way too static.",                    upvotes:19, border_color:'border-[#00B341]' },
  { id:'c8',  idea_id:'i3',  author_id:'u6', text:"Would love to see this for professional certifications, not just uni courses.",               upvotes:11, border_color:'border-[#E8A117]' },
  { id:'c9',  idea_id:'i4',  author_id:'u1', text:"Splitwise already does this well. Need a much stronger differentiation angle.",              upvotes:7,  border_color:'border-[#E8A117]' },
  { id:'c10', idea_id:'i5',  author_id:'u3', text:"Love the eco angle! Would this integrate with existing grocery delivery apps?",              upvotes:15, border_color:'border-[#534AB7]' },
  { id:'c11', idea_id:'i5',  author_id:'u1', text:"The data on eco-labelling is fragmented. Curation would be your real moat.",                upvotes:9,  border_color:'border-[#00B341]' },
  { id:'c12', idea_id:'i6',  author_id:'u3', text:"We use HireVue but it's expensive. A cheaper async tool would be fantastic.",                upvotes:22, border_color:'border-[#534AB7]' },
  { id:'c13', idea_id:'i6',  author_id:'u4', text:"The ROI story sells itself — just calculate hours saved per hire.",                           upvotes:14, border_color:'border-[#00B341]' },
  { id:'c14', idea_id:'i7',  author_id:'u8', text:"As a lawyer I'd trust an AI that flags clauses rather than advises. Right positioning.",    upvotes:28, border_color:'border-[#534AB7]' },
  { id:'c15', idea_id:'i7',  author_id:'u6', text:"We signed a bad vendor contract last year. Wish this existed then.",                         upvotes:17, border_color:'border-[#00B341]' },
  { id:'c16', idea_id:'i7',  author_id:'u2', text:"Regulatory risk in legaltech is real — make sure you nail the disclaimers.",                 upvotes:8,  border_color:'border-[#E8A117]' },
  { id:'c17', idea_id:'i8',  author_id:'u5', text:"As a digital nomad this is exactly what I need. Coworker.com UI is terrible.",              upvotes:13, border_color:'border-[#534AB7]' },
  { id:'c18', idea_id:'i8',  author_id:'u3', text:"The differentiator would be fast-wifi ratings and power outlet density reviews.",            upvotes:9,  border_color:'border-[#00B341]' },
  { id:'c19', idea_id:'i9',  author_id:'u7', text:"Founders NEED this. Every week I see someone share terrible terms-of-service.",             upvotes:31, border_color:'border-[#534AB7]' },
  { id:'c20', idea_id:'i9',  author_id:'u1', text:"Position it as a second opinion tool, not legal advice. That's the compliance key.",        upvotes:24, border_color:'border-[#00B341]' },
  { id:'c21', idea_id:'i10', author_id:'u4', text:"Very competitive space. What's the hook that makes people not quit after week 2?",           upvotes:6,  border_color:'border-[#E8A117]' },
  { id:'c22', idea_id:'i11', author_id:'u2', text:"We used Parker Dewey and it worked well. The SMB side is definitely underserved.",           upvotes:16, border_color:'border-[#534AB7]' },
  { id:'c23', idea_id:'i11', author_id:'u6', text:"Key insight: SMBs won't pay upfront. Free first project with a hire option is the unlock.", upvotes:12, border_color:'border-[#00B341]' },
];

/* ── Run seed ──────────────────────────────────────────────────────── */
const insertUser = db.prepare(`
  INSERT OR IGNORE INTO users (id, name, username, email, password, bio, initials, plan)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertIdea = db.prepare(`
  INSERT OR IGNORE INTO ideas
    (id, title, problem, category, target_market, target_audience, competitors,
     is_public, status, author_id, submitted_days, votes, score,
     ai_score, sentiment_score, community_score, score_label, vote_trend)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertComment = db.prepare(`
  INSERT OR IGNORE INTO comments (id, idea_id, author_id, text, upvotes, border_color)
  VALUES (?, ?, ?, ?, ?, ?)
`);

const seedAll = db.transaction(() => {
  let uCount = 0, iCount = 0, cCount = 0;

  for (const u of users) {
    const result = insertUser.run(u.id, u.name, u.username, u.email, HASH, u.bio, u.initials, u.plan);
    if (result.changes) uCount++;
  }

  for (const i of ideas) {
    const result = insertIdea.run(
      i.id, i.title, i.problem, i.category, i.target_market, i.target_audience,
      i.competitors, i.is_public, i.status, i.author_id, i.submitted_days,
      i.votes, i.score, i.ai_score, i.sentiment_score, i.community_score,
      i.score_label, i.vote_trend
    );
    if (result.changes) iCount++;
  }

  for (const c of comments) {
    const result = insertComment.run(c.id, c.idea_id, c.author_id, c.text, c.upvotes, c.border_color);
    if (result.changes) cCount++;
  }

  return { uCount, iCount, cCount };
});

try {
  const { uCount, iCount, cCount } = seedAll();
  console.log('\n✅ Seed complete:');
  console.log(`   ${uCount} users inserted   (${users.length} total in seed)`);
  console.log(`   ${iCount} ideas inserted   (${ideas.length} total in seed)`);
  console.log(`   ${cCount} comments inserted (${comments.length} total in seed)`);
  console.log('\n   Test account: arjun@ideaproof.dev / password123\n');
} catch (err) {
  console.error('❌ Seed failed:', err.message);
  process.exit(1);
}
