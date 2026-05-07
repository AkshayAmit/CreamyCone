# Payment Setup

This full-stack version currently includes:

- Cash on Delivery
- Mock online payment

The mock online payment marks an order as `Paid` so you can test the complete checkout, email, admin dashboard, and order-tracking flow without connecting a live payment provider.

To add a real gateway later, keep the same backend pattern:

1. Create a payment order on the server.
2. Open the provider checkout on the frontend.
3. Verify the provider signature or webhook on the server.
4. Mark the order as paid only after server-side verification.

Never place payment secret keys in browser code.
