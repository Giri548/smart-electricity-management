# Module 3: Billing Workflow & Invoice Lifecycle

PowerGrid follows a four-stage monthly billing lifecycle:

1. **Meter Reading Aggregation**: Total kWh consumption is collected for the billing cycle.
2. **Invoice Generation**: Calculated using the connection tariff rate (`$0.14` residential, `$0.16` commercial, `$0.18` industrial).
3. **Payment Status Tracking**: Invoices transition from `Pending` → `Paid` (or `Overdue` past the due date).
4. **Receipt & Download**: Customers and admins can download a formatted invoice statement at any time.
