# Firebase Security Specification

## 1. Data Invariants
- Users can only read and write their own private profile data.
- Products can only be created by authenticated users, and modified/deleted by the owner.
- Orders can be read by the buyer and the seller.
- Chats can only be read and written by participants of the chat thread.
- Group posts and messages can only be read and created by members of that group.

## 2. The "Dirty Dozen" Payloads
1. **Identity Spoofing**: Attempt to create a product where `sellerId` does not match the authenticated user's ID.
2. **Unauthorized Read**: Attempt to read a chat thread where the user is not in the `participants` array.
3. **Privilege Escalation**: Attempt to update a user profile to set `role: 'admin'`.
4. **State Shortcutting**: Attempt to update an order status from 'pending' directly to 'delivered' without being the seller.
5. **Orphaned Write**: Attempt to create a post in a community group that does not exist.
6. **Resource Poisoning**: Attempt to set a product price to a negative value or a string instead of a positive number.
7. **Type Mismatch**: Attempt to update a user's `completedOrders` with a boolean instead of an integer.
8. **Size Limit Exceeded**: Attempt to create a chat message with a 2MB text string.
9. **Schema Violation**: Attempt to write a ghost field (e.g., `isVerified: true`) when creating a product.
10. **Unauthorized Deletion**: Attempt to delete another user's product.
11. **Cross-Tenant Access**: Attempt to read a group file for a group the user hasn't joined.
12. **Timestamp Forgery**: Attempt to create a post with a `createdAt` value set to a past or future date, instead of the server timestamp.
