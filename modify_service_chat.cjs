const fs = require('fs');

const path = 'src/components/ServiceChat.tsx';
let content = fs.readFileSync(path, 'utf8');

if (!content.includes('serviceStatus')) {
  content = content.replace(
    "const [loading, setLoading] = useState(true);",
    "const [loading, setLoading] = useState(true);\n  const [serviceStatus, setServiceStatus] = useState<string>('active');"
  );
  
  content = content.replace(
    "const threads = await api.getChatThreads();",
    "const [threads, requests] = await Promise.all([\n        api.getChatThreads(),\n        api.getServiceRequests()\n      ]);\n      const req = requests.find((r: any) => r.id === requestId);\n      if (req?.status === 'completed' || req?.escrowStatus === 'released') {\n        setServiceStatus('completed');\n        setTimeout(onClose, 3000);\n      }"
  );

  content = content.replace(
    "className=\"fixed bottom-4 right-4 w-[360px]",
    "className={`fixed bottom-4 right-4 w-[360px] ${serviceStatus === 'completed' ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100 scale-100'} transition-all duration-500`"
  );
  
  fs.writeFileSync(path, content, 'utf8');
  console.log('ServiceChat.tsx modified successfully');
}
