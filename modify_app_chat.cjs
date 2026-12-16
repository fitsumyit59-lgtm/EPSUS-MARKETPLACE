const fs = require('fs');

const path = 'src/App.tsx';
let content = fs.readFileSync(path, 'utf8');

// 1. Add import for ServiceChat
if (!content.includes('ServiceChat')) {
  content = content.replace(
    "import { OrderTracker } from './components/OrderTracker';",
    "import { OrderTracker } from './components/OrderTracker';\nimport { ServiceChat } from './components/ServiceChat';"
  );
}

// 2. Add state for activeServiceChat
if (!content.includes('activeServiceChat')) {
  content = content.replace(
    "const [selectedChatThread, setSelectedChatThread] = useState<ChatThread | null>(null);",
    "const [selectedChatThread, setSelectedChatThread] = useState<ChatThread | null>(null);\n  const [activeServiceChat, setActiveServiceChat] = useState<any>(null);"
  );
}

// 3. Modify handleStartChatWithUser
content = content.replace(
  /const handleStartChatWithUser = async \(targetUser: any\) => \{[\s\S]*?try \{/,
  `const handleStartChatWithUser = async (targetUser: any) => {
    if (!currentUser) {
      setAuthMode('login');
      setIsAuthModalOpen(true);
      window.history.pushState({ ...window.history.state, isAuthModalOpen: true }, '');
      showToast('Please sign in to message users or providers.');
      return;
    }
    let targetUserId = targetUser?.userId || targetUser?.providerUserId;
    if (!targetUserId && targetUser?.id && typeof targetUser.id === 'string' && !targetUser.id.startsWith('prov-') && !targetUser.id.startsWith('prod-')) {
      targetUserId = targetUser.id;
    }
    
    const targetName = targetUser?.name || targetUser?.user?.name || targetUser?.providerName || 'User';
    
    if (!targetUserId) {
      console.warn('Attempted to start chat with invalid user ID:', targetUserId);
      setActiveView('chats');
      window.history.pushState({ view: 'chats' }, '', '/chats');
      return;
    }

    if (targetUser?.requestId) {
      setActiveServiceChat({
        requestId: targetUser.requestId,
        serviceTitle: targetUser.serviceTitle || 'Service Chat',
        otherUserId: targetUserId,
        otherUserName: targetName
      });
      return;
    }

    try {`
);

// 4. Add <ServiceChat /> to the render tree
if (!content.includes('<ServiceChat')) {
  content = content.replace(
    "{/* Modals & Overlays */}",
    "{/* Service Floating Chat */}\n        {activeServiceChat && currentUser && (\n          <ServiceChat\n            currentUser={currentUser}\n            requestId={activeServiceChat.requestId}\n            serviceTitle={activeServiceChat.serviceTitle}\n            otherUserId={activeServiceChat.otherUserId}\n            otherUserName={activeServiceChat.otherUserName}\n            onClose={() => setActiveServiceChat(null)}\n          />\n        )}\n\n        {/* Modals & Overlays */}"
  );
}

fs.writeFileSync(path, content, 'utf8');
console.log('App.tsx modified successfully');
