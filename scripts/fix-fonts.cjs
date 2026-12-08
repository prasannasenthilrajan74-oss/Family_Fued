const fs = require('fs');
let css = fs.readFileSync('src/index.css', 'utf8');

// Replace all decorative fonts with authentic TV show-style fonts
const replacements = [
  ["'Bebas Neue', 'Oswald', sans-serif", "'Anton', 'Barlow Condensed', sans-serif"],
  ["'Bebas Neue', sans-serif !important", "'Anton', 'Barlow Condensed', sans-serif !important"],
  ["'Bebas Neue', sans-serif", "'Anton', 'Barlow Condensed', sans-serif"],
  ["'Rajdhani', sans-serif", "'Barlow Condensed', 'Oswald', sans-serif"],
  ["'Cinzel', serif", "'Barlow Condensed', 'Oswald', sans-serif"],
  ["'Playfair Display', 'Georgia', serif", "'Barlow Condensed', 'Oswald', sans-serif"],
];

replacements.forEach(([from, to]) => {
  while (css.includes(from)) {
    css = css.replace(from, to);
  }
});

fs.writeFileSync('src/index.css', css, 'utf8');
console.log('Done.');
console.log('Anton count:', (css.match(/Anton/g) || []).length);
console.log('Barlow Condensed count:', (css.match(/Barlow Condensed/g) || []).length);
