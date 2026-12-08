const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');

const wb = XLSX.readFile(path.join(__dirname, '../public/Cine-feud-master-sheet.xlsx'));

// ── Read Sheet1 in the exact row order they appear ─────────────────────────
const ws1 = wb.Sheets['Sheet1'];
const rows = XLSX.utils.sheet_to_json(ws1, { header: 1 });

const orderedQuestions = []; // preserves Sheet1 row order
let currentQ = null;

rows.forEach(row => {
  if (row[0] && typeof row[0] === 'number') {
    const text = row[2] !== undefined ? String(row[2]).trim() : '';
    currentQ = {
      id: row[0],
      question: String(row[1] || '').trim(),
      answers: text ? [{ text, count: Number(row[3]) || 0 }] : []
    };
    orderedQuestions.push(currentQ);
  } else if (currentQ && row[2] !== undefined) {
    const text = String(row[2]).trim();
    if (text && text.length < 120) {
      currentQ.answers.push({ text, count: Number(row[3]) || 0 });
    }
  }
});

console.log('Sheet1 order:');
orderedQuestions.forEach((q, i) =>
  console.log(`  ${i + 1}. [Q${q.id}] ${q.question.slice(0, 65)}`)
);

// ── Build game rounds ──────────────────────────────────────────────────────
const gameRounds = orderedQuestions.map(q => {
  const sorted = [...q.answers]
    .filter(a => a.text && a.text.length > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return {
    id: 'round-q' + q.id,
    question: q.question,
    answers: sorted.map((a, i) => ({
      id: 'q' + q.id + '-a' + i,
      text: a.text,
      points: a.count,
      revealed: false
    }))
  };
});

const game = {
  id: 'cinefeud-vitsion',
  name: "VITSION'S CINEFEUD",
  rounds: gameRounds
};

const outPath = path.join(__dirname, '../src/data/cinefeud-game.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(game, null, 2));

console.log(`\nTotal rounds: ${game.rounds.length}`);
console.log('Written to:', outPath);
