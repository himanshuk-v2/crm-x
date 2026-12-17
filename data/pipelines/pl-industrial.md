# CRM-X Pipeline: Industrial Automation

Records are stored as JSON inside this Markdown document. Edit through CRM-X to preserve the data format.

```json
{
  "pipeline": {
    "id": "pl-industrial",
    "name": "Industrial Automation",
    "stages": [
      "New",
      "Contacted",
      "Qualified",
      "Proposal",
      "Negotiation",
      "Won",
      "Lost"
    ]
  },
  "deals": [
    {
      "id": "d4",
      "name": "Factory assessment",
      "companyId": "c4",
      "contactIds": [
        "p4"
      ],
      "productIds": [],
      "pipelineId": "pl-industrial",
      "stage": "Contacted",
      "value": 950000,
      "closingDate": "2027-04-10",
      "owner": "Himanshu",
      "source": "Website",
      "notes": "Initial discovery."
    }
  ]
}
```
