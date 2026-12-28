# Module 2: Smart Meter Data Schema

Each connected meter in PowerGrid tracks the following attributes:

- `meterNo` (string): Unique hardware identifier (e.g., `MTR-448901`)
- `customerId` (string): Linked customer account ID (e.g., `CUST-1001`)
- `area` (string): Distribution zone (`North Zone`, `Central Hub`, `East Sector`, `West Industrial`, `South District`)
- `type` (enum): `Residential`, `Commercial`, or `Industrial`
- `monthlyUnits` (number): Current billing cycle consumption in kWh
- `status` (enum): `Active` or `Inactive`
