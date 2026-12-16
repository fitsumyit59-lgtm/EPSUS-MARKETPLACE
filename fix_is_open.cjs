const fs = require('fs');
let code = fs.readFileSync('src/components/find-friends/OnboardingModal.tsx', 'utf8');

const t1 = `  const [step, setStep] = useState(1);`;
const r1 = `  if (!isOpen) return null;\n\n  const [step, setStep] = useState(1);`;

if (code.includes(t1)) {
  fs.writeFileSync('src/components/find-friends/OnboardingModal.tsx', code.replace(t1, r1));
  console.log("Success");
} else {
  console.log("Not found");
}
