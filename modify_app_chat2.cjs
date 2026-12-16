const fs = require('fs');

const path = 'src/App.tsx';
let content = fs.readFileSync(path, 'utf8');

if (!content.includes('<ServiceChat')) {
  content = content.replace(
    "{/* Order & Dorm Delivery Modal */}",
    "{/* Service Floating Chat */}\n      {activeServiceChat && currentUser && (\n        <ServiceChat\n          currentUser={currentUser}\n          requestId={activeServiceChat.requestId}\n          serviceTitle={activeServiceChat.serviceTitle}\n          otherUserId={activeServiceChat.otherUserId}\n          otherUserName={activeServiceChat.otherUserName}\n          onClose={() => setActiveServiceChat(null)}\n        />\n      )}\n\n      {/* Order & Dorm Delivery Modal */}"
  );
  fs.writeFileSync(path, content, 'utf8');
  console.log('App.tsx rendering modified successfully');
}
