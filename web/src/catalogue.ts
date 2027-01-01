export type Account = { name: string; description: string } & (
  | { series: string }
  | { children: [Account, ...Account[]] }
);

function line(series: string, name: string, description: string): Account {
  return { series, name, description };
}

function group(name: string, description: string, children: [Account, ...Account[]]): Account {
  return { name, description, children };
}

export const funding = [
  group("Income & wealth", "Taxes on income, capital gains and business profits.", [
    group(
      "Income & capital gains",
      "Income tax collected through PAYE, Self Assessment and other routes, plus Capital Gains Tax. This group includes payments by companies as well as households.",
      [
        line(
          "LISB",
          "Self assessment",
          "Income tax collected through tax returns, including tax on self-employment profits and rental income.",
        ),
        line(
          "MS62",
          "Capital gains tax",
          "Tax on gains from disposing of assets such as shares or a second home. The ONS also includes legacy tax in this line.",
        ),
        line(
          "MS6W",
          "PAYE",
          "Income tax that employers and pension providers deduct from pay and pensions through Pay As You Earn.",
        ),
        line(
          "MF6X",
          "Other income tax",
          "Repayments and certain tax credits outweigh receipts from company income tax and tax deducted from interest, reducing total income tax revenue.",
        ),
      ],
    ),
    group(
      "Business taxes",
      "Taxes on business profits, including Corporation Tax and Petroleum Revenue Tax.",
      [
        line(
          "CPRN",
          "Corporation tax",
          "Tax on company profits before deducting tax credits. This figure also includes the Bank Surcharge, Diverted Profits Tax and Energy Profits Levy.",
        ),
        line(
          "ACCJ",
          "Petroleum tax",
          "Petroleum Revenue Tax applies to profits from certain older oil and gas fields. Companies can reclaim past tax against later losses, so net receipts can be negative.",
        ),
        line(
          "MF6Z",
          "Misc. business tax",
          "Other taxes on business income that the ONS reports separately from Corporation Tax and Petroleum Revenue Tax.",
        ),
      ],
    ),
  ]),
  group(
    "Production taxes",
    "Taxes on goods and services and on business activities such as occupying commercial property.",
    [
      line(
        "NZGF",
        "VAT",
        "Value Added Tax on goods and services. Businesses generally pay the government the VAT they charge customers less the VAT they can reclaim on purchases.",
      ),
      group(
        "Product duties",
        "Taxes on alcoholic drinks, tobacco products and fuel, charged separately from VAT.",
        [
          line(
            "MF6V",
            "Alcohol",
            "Duty on alcoholic drinks such as beer, wine and spirits. The amount depends on the volume of pure alcohol and the applicable duty rate.",
          ),
          line(
            "GTAO",
            "Tobacco",
            "Duty on cigarettes, cigars, rolling tobacco and other tobacco products.",
          ),
          line(
            "CUDG",
            "Fuel duty",
            "Duty on fuels such as petrol and diesel, usually charged per litre.",
          ),
        ],
      ),
      line(
        "CUKY",
        "Business rates",
        "Tax on non-domestic properties such as shops, offices and warehouses. This figure covers the share recorded as central government revenue.",
      ),
      group(
        "Stamp duties",
        "Taxes on share and property transactions and certain residential property holdings.",
        [
          line(
            "BKST",
            "Share stamp duty",
            "Tax on purchases of shares, including electronic transactions subject to Stamp Duty Reserve Tax.",
          ),
          line(
            "MM9F",
            "Land stamp duty",
            "Includes Stamp Duty Land Tax on property transactions and the Annual Tax on Enveloped Dwellings.",
          ),
        ],
      ),
      line(
        "EKED",
        "Business vehicles",
        "Vehicle Excise Duty paid by businesses to license vehicles for use on public roads. Household payments appear under Other taxes.",
      ),
      line(
        "FV2H",
        "Customs duties",
        "Taxes on goods imported into the UK. The rate depends on the goods and where they come from.",
      ),
      line(
        "MF6W",
        "Other production",
        "Other taxes on goods, services and production, including Air Passenger Duty, Insurance Premium Tax and Landfill Tax.",
      ),
    ],
  ),
  group(
    "Contrib. & receipts",
    "Social contributions and investment income, plus rent and other receipts including the accounting entry for depreciation.",
    [
      line(
        "AIIH",
        "Social contributions",
        "Compulsory payments mainly made through National Insurance by employees, employers and self-employed people.",
      ),
      line(
        "LIQP",
        "Interest & dividends",
        "Income the government earns from lending money, holding deposits and owning shares.",
      ),
      group(
        "Other receipts",
        "Rent and other income, plus a non-cash entry that matches the cost of using government assets.",
        [
          line(
            "NRLN",
            "Operating surplus",
            "The accounts record income equal to the depreciation of government assets. This offsets the depreciation charge on the spending side without bringing in cash.",
          ),
          line(
            "NMCK",
            "Rent",
            "Income from allowing others to use government-owned land or natural resources.",
          ),
          line(
            "MF75",
            "Other receipts (n.e.c.)",
            "Remaining current receipts outside the main categories, including amounts recorded for standardised guarantee schemes.",
          ),
        ],
      ),
    ],
  ),
  group(
    "Other taxes",
    "Taxes outside the production and income categories, including TV licences, household vehicle duty and the Bank Levy.",
    [
      line("DH7A", "TV licence", "TV licence fees, which the national accounts classify as a tax."),
      line(
        "CDDZ",
        "Household vehicles",
        "Vehicle Excise Duty paid by households to license vehicles for use on public roads. Business payments appear under Production taxes.",
      ),
      line(
        "KIH3",
        "Bank levy",
        "A tax based on certain liabilities and equity on banks’ balance sheets. It is separate from tax on bank profits.",
      ),
      line(
        "MF72",
        "Other taxes (n.e.c.)",
        "Other tax receipts, including passport fees and business rates paid by bodies that provide services free or at subsidised prices.",
      ),
    ],
  ),
  line(
    "-NMFJ",
    "Net borrowing",
    "The gap between central government spending and receipts for the year. It measures the annual shortfall, distinct from the total debt outstanding.",
  ),
] satisfies Account[];

export const spending = [
  group(
    "Goods & services",
    "The day-to-day cost of providing public services, including staff, purchases and depreciation, after deducting sales and work counted as investment.",
    [
      line(
        "NMBG",
        "Staff costs",
        "Pay for central government employees, including wages, salaries and employer contributions to pensions and National Insurance.",
      ),
      line(
        "-MUT5",
        "Output offset",
        "The accounts deduct goods and services the government sells and work it produces for its own investment, such as some in-house research and development.",
      ),
      line(
        "MF76",
        "Purchases",
        "Goods and services bought to run public services or supply them to households, such as medical supplies and contracted services.",
      ),
      line(
        "NSRN",
        "Depreciation",
        "The estimated value that assets such as buildings and equipment lose through use and ageing during the year. An equal amount appears under Operating surplus.",
      ),
    ],
  ),
  group(
    "Net social benefits",
    "Benefits paid to households, including the State Pension, plus public service pension payments less contributions received.",
    [
      line(
        "QYRJ",
        "NI fund benefits",
        "Benefits paid from the National Insurance Fund, mainly the State Pension. Public service workplace pensions are counted separately.",
      ),
      line(
        "NZGO",
        "Social assistance",
        "Benefits outside the National Insurance Fund that help people on low incomes, unemployed people, disabled people and carers.",
      ),
      group(
        "Public service pensions",
        "Workplace pensions for public servants, separate from the State Pension. Contributions exceeded pension payments this year, so the balance reduces net spending.",
        [
          line(
            "MF77",
            "Pension payments",
            "Payments to retired public servants and their dependants before deducting contributions to the schemes.",
          ),
          line(
            "-MF6Q",
            "Pension contributions",
            "Public service employees and their employers pay into workplace pension schemes. The accounts deduct these contributions from pension payments when calculating net spending.",
          ),
        ],
      ),
    ],
  ),
  group(
    "Transfers & grants",
    "Payments to local government and other recipients for ongoing costs, plus transfers abroad less amounts received from overseas.",
    [
      group(
        "International",
        "Current payments to overseas recipients, including the EU, less transfers received from abroad.",
        [
          line(
            "M9LH",
            "EU contributions",
            "UK contributions to the EU budget based on VAT and national income, after the UK rebate. Payments under the withdrawal agreement appear under Paid abroad.",
          ),
          line(
            "NMDZ",
            "Paid abroad",
            "Current transfers to overseas recipients, including UK payments to the EU under the withdrawal agreement.",
          ),
          line(
            "-NMDL",
            "From abroad",
            "Current transfers received from overseas. The accounts deduct them from payments abroad to calculate the net cost.",
          ),
        ],
      ),
      line(
        "QYJR",
        "Local government",
        "Funding central government passes to local authorities for day-to-day services. Grants for capital projects appear under Gross investment.",
      ),
      line(
        "NMFC",
        "Other grants",
        "Other grants for ongoing costs, excluding current transfers to local government and overseas recipients.",
      ),
    ],
  ),
  group(
    "Gross investment",
    "Investment in assets plus capital transfers paid out, less capital transfers received. This figure is measured before depreciation.",
    [
      line(
        "MS5Z",
        "Capital formation",
        "Investment in assets such as roads, buildings and equipment, less disposals. It also includes changes in inventories and holdings of valuables.",
      ),
      group(
        "Transfers in",
        "Capital transfers received from other sectors. These reduce the amount central government needs to fund for investment.",
        [
          line(
            "-NMGL",
            "From local govt",
            "Capital transfers from local authorities to central government, deducted from gross investment spending.",
          ),
          line(
            "-MM9G",
            "From public corps",
            "Capital transfers from publicly owned businesses to central government. Any receipts reduce gross investment spending.",
          ),
          line(
            "-ANNN",
            "From private sector",
            "Capital transfers from the private sector to central government. The accounts deduct these receipts from investment spending.",
          ),
        ],
      ),
      group(
        "Transfers out",
        "Capital grants and other transfers that help recipients acquire assets or cover losses, including payments to the Bank of England’s Asset Purchase Facility Fund.",
        [
          line(
            "MF78",
            "To local govt",
            "Capital transfers to local authorities, including grants for long-term projects such as building or improving infrastructure.",
          ),
          line(
            "MF79",
            "To public corps",
            "Capital transfers to publicly owned businesses, including grants to help them invest in assets.",
          ),
          line(
            "ANNI",
            "To private sector",
            "Capital transfers to private sector recipients, including grants to help businesses and households acquire or improve assets.",
          ),
          line(
            "MF7A",
            "To BoE APF fund",
            "Treasury payments to cover losses on the Bank of England’s Asset Purchase Facility, which bought bonds under quantitative easing.",
          ),
        ],
      ),
    ],
  ),
  group(
    "Subsidies & interest",
    "Payments to support producers and central government interest costs.",
    [
      line(
        "NMCD",
        "Subsidies",
        "Payments to producers that help cover production costs or lower the prices customers pay for goods and services.",
      ),
      line(
        "NMFX",
        "Interest",
        "Interest on central government debt, including inflation adjustments on index-linked bonds. The ONS also includes investment income attributable to insurance policyholders.",
      ),
    ],
  ),
] satisfies Account[];
