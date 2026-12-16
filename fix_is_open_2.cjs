const fs = require('fs');
let code = fs.readFileSync('src/components/find-friends/OnboardingModal.tsx', 'utf8');

const t1 = `  if (!isOpen) return null;\n\n  const [step, setStep] = useState(1);`;
const r1 = `  const [step, setStep] = useState(1);`;

const t2 = `  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-0 sm:p-4">`;
const r2 = `  if (!isOpen) return null;\n\n  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-0 sm:p-4">`;

if (code.includes(t1) && code.includes(t2)) {
  code = code.replace(t1, r1).replace(t2, r2);
  fs.writeFileSync('src/components/find-friends/OnboardingModal.tsx', code);
  console.log("Success");
} else {
  console.log("Not found");
}
