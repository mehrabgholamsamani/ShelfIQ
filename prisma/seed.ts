import {
  AnalyzerSource,
  PrismaClient,
  ProcessingStatus,
  ProgressStep,
  VisitStatus,
} from "@prisma/client";

const prisma = new PrismaClient();
const DAY = 86_400_000;
const anchor = new Date("2026-08-10T10:00:00.000Z");
let randomState = 0x51f15eed;
const random = () => {
  randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
  return randomState / 2 ** 32;
};
const jitter = (amount: number) => (random() - 0.5) * amount;

const locations = [
  {
    city: "Helsinki",
    region: "Uusimaa",
    lat: 60.1699,
    lng: 24.9384,
    streets: [
      "Mannerheimintie 22",
      "Hämeentie 18",
      "Lauttasaarentie 31",
      "Malminkaari 12",
      "Korkeavuorenkatu 9",
      "Itäkatu 5",
      "Pasilankatu 2",
    ],
  },
  {
    city: "Tampere",
    region: "Pirkanmaa",
    lat: 61.4978,
    lng: 23.761,
    streets: [
      "Hämeenkatu 16",
      "Sammonkatu 28",
      "Lindforsinkatu 2",
      "Tesomankatu 4",
      "Pispalan valtatie 65",
      "Kalevantie 8",
    ],
  },
  {
    city: "Turku",
    region: "Varsinais-Suomi",
    lat: 60.4518,
    lng: 22.2666,
    streets: [
      "Eerikinkatu 19",
      "Uudenmaankatu 17",
      "Satakunnantie 10",
      "Skanssinkatu 10",
      "Linnankatu 45",
      "Yliopistonkatu 12",
    ],
  },
  {
    city: "Oulu",
    region: "North Ostrobothnia",
    lat: 65.0121,
    lng: 25.4651,
    streets: [
      "Kirkkokatu 14",
      "Kajaanintie 38",
      "Ritaharjuntie 49",
      "Isokatu 32",
      "Kauppurienkatu 9",
      "Revontie 2",
    ],
  },
] as const;
const retailerNames = ["Aurora Market", "Kide Foods", "Sisu Grocer"] as const;
const storeLabels = [
  "Central",
  "Harbour",
  "Station",
  "Market Hall",
  "Riverside",
  "North",
  "West",
];

async function main() {
  await prisma.detection.deleteMany();
  await prisma.issueEvent.deleteMany();
  await prisma.fieldRoute.deleteMany();
  await prisma.issue.deleteMany();
  await prisma.analysisJob.deleteMany();
  await prisma.shelfImage.deleteMany();
  await prisma.visit.deleteMany();
  await prisma.storeProductTarget.deleteMany();
  await prisma.store.deleteMany();
  await prisma.retailer.deleteMany();
  await prisma.product.deleteMany();
  await prisma.productAlias.deleteMany();
  await prisma.category.deleteMany();
  await prisma.brand.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();

  const organization = await prisma.organization.create({
    data: { name: "NorthPeak Beverages" },
  });
  await prisma.user.create({
    data: {
      organizationId: organization.id,
      name: "Aino Lehtinen",
      email: "aino@shelfiq.demo",
    },
  });
  const categories = await Promise.all(
    ["Energy Drinks", "Functional Beverages"].map((name) =>
      prisma.category.create({ data: { name } }),
    ),
  );
  const energy = categories[0]!;
  const functional = categories[1]!;
  const brandDefinitions = [
    { name: "NorthPeak", isOwned: true, organizationId: organization.id },
    { name: "Volt Fox", isOwned: false },
    { name: "Arctic Rush", isOwned: false },
    { name: "Pulse Works", isOwned: false },
    { name: "Nori Spark", isOwned: false },
  ];
  const brands = await Promise.all(
    brandDefinitions.map((data) => prisma.brand.create({ data })),
  );
  const brandByName = new Map(brands.map((brand) => [brand.name, brand]));
  const productDefinitions = [
    ["NorthPeak", "NorthPeak Original 330ml", "NP-ORG-330", 330, energy.id],
    ["NorthPeak", "NorthPeak Zero 330ml", "NP-ZER-330", 330, energy.id],
    ["NorthPeak", "NorthPeak Mango 330ml", "NP-MAN-330", 330, energy.id],
    ["NorthPeak", "NorthPeak Lime 330ml", "NP-LIM-330", 330, energy.id],
    ["NorthPeak", "NorthPeak Original 500ml", "NP-ORG-500", 500, energy.id],
    ["NorthPeak", "NorthPeak Zero 500ml", "NP-ZER-500", 500, energy.id],
    ["Volt Fox", "Volt Fox Classic 330ml", "VF-CLA-330", 330, energy.id],
    ["Volt Fox", "Volt Fox Sugar Free 330ml", "VF-ZER-330", 330, energy.id],
    ["Volt Fox", "Volt Fox Berry 500ml", "VF-BER-500", 500, energy.id],
    ["Arctic Rush", "Arctic Rush Ice 330ml", "AR-ICE-330", 330, energy.id],
    ["Arctic Rush", "Arctic Rush Citrus 330ml", "AR-CIT-330", 330, energy.id],
    ["Arctic Rush", "Arctic Rush Max 500ml", "AR-MAX-500", 500, energy.id],
    ["Pulse Works", "Pulse Works Original 330ml", "PW-ORG-330", 330, energy.id],
    ["Pulse Works", "Pulse Works Tropical 330ml", "PW-TRO-330", 330, energy.id],
    [
      "Pulse Works",
      "Pulse Works Focus 400ml",
      "PW-FOC-400",
      400,
      functional.id,
    ],
    ["Nori Spark", "Nori Spark Yuzu 330ml", "NS-YUZ-330", 330, functional.id],
    ["Nori Spark", "Nori Spark Ginger 330ml", "NS-GIN-330", 330, functional.id],
    ["Nori Spark", "Nori Spark Mate 330ml", "NS-MAT-330", 330, functional.id],
  ] as const;
  const products = await Promise.all(
    productDefinitions.map(([brand, name, sku, sizeMl, categoryId]) =>
      prisma.product.create({
        data: {
          brandId: brandByName.get(brand)!.id,
          categoryId,
          name,
          sku,
          sizeMl,
          priorityWeight:
            sku === "NP-ZER-330"
              ? 0.95
              : sku === "NP-ORG-330"
                ? 0.85
                : sku === "NP-MAN-330"
                  ? 0.75
                  : sku.startsWith("NP-")
                    ? 0.6
                    : 0.3,
        },
      }),
    ),
  );
  await prisma.productAlias.createMany({
    data: products.flatMap((product) => {
      const base = product.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
      return [
        { productId: product.id, normalizedName: base },
        { productId: product.id, normalizedName: product.sku.toLowerCase() },
      ];
    }),
  });
  const northPeak = products.filter((product) => product.sku.startsWith("NP-"));
  const competitors = products.filter(
    (product) => !product.sku.startsWith("NP-"),
  );
  const retailers = await Promise.all(
    retailerNames.map((name) => prisma.retailer.create({ data: { name } })),
  );

  const stores: Array<{
    id: string;
    name: string;
    city: string;
    region: string;
    retailerIndex: number;
  }> = [];
  let storeNumber = 0;
  for (const location of locations) {
    for (const street of location.streets) {
      const retailerIndex = storeNumber % retailers.length;
      const retailer = retailers[retailerIndex]!;
      const store = await prisma.store.create({
        data: {
          retailerId: retailer.id,
          name: `${retailer.name} ${location.city} ${storeLabels[storeNumber % storeLabels.length]}`,
          address: `${street}, ${location.city}`,
          city: location.city,
          region: location.region,
          latitude: location.lat + jitter(0.12),
          longitude: location.lng + jitter(0.16),
          priorityWeight:
            location.city === "Tampere" && storeNumber % 4 !== 0
              ? 0.85
              : retailerIndex === 0
                ? 0.7
                : 0.5,
        },
      });
      stores.push({
        id: store.id,
        name: store.name,
        city: store.city,
        region: store.region,
        retailerIndex,
      });
      storeNumber += 1;
    }
  }

  for (const [storeIndex, store] of stores.entries()) {
    for (const [productIndex, product] of northPeak.entries()) {
      await prisma.storeProductTarget.create({
        data: {
          storeId: store.id,
          productId: product.id,
          required: productIndex < 4 || storeIndex % 3 !== 0,
          targetFacings:
            store.city === "Tampere" && product.sku === "NP-ZER-330"
              ? 4
              : store.city === "Tampere" && product.sku === "NP-ORG-330"
                ? 6
                : productIndex < 2
                  ? 3
                  : 2,
        },
      });
    }
  }

  const targets = await prisma.storeProductTarget.findMany();
  const targetMap = new Map(
    targets.map((target) => [`${target.storeId}:${target.productId}`, target]),
  );
  const visitRows: Array<{
    id: string;
    storeId: string;
    visitedAt: Date;
    status: VisitStatus;
    notes: string | null;
  }> = [];
  const imageRows: Array<{
    id: string;
    visitId: string;
    categoryId: string;
    imageUrl: string;
    processingStatus: ProcessingStatus;
    progressStep: ProgressStep;
    analyzerSource: AnalyzerSource;
    processedAt: Date;
  }> = [];
  const detectionRows: Array<{
    id: string;
    shelfImageId: string;
    productId: string;
    confidence: number;
    bboxX: number;
    bboxY: number;
    bboxWidth: number;
    bboxHeight: number;
    facingCount: number;
  }> = [];

  for (const [storeIndex, store] of stores.entries()) {
    for (let visitIndex = 0; visitIndex < 13; visitIndex += 1) {
      const daysAgo = 89 - visitIndex * 7 + (storeIndex % 3);
      const visitedAt = new Date(
        anchor.getTime() - daysAgo * DAY + (storeIndex % 7) * 3_600_000,
      );
      const visitId = `visit_${String(storeIndex).padStart(2, "0")}_${String(visitIndex).padStart(2, "0")}`;
      const imageId = `scan_${String(storeIndex).padStart(2, "0")}_${String(visitIndex).padStart(2, "0")}`;
      visitRows.push({
        id: visitId,
        storeId: store.id,
        visitedAt,
        status: VisitStatus.COMPLETED,
        notes: visitIndex === 12 ? "Routine shelf audit completed." : null,
      });
      imageRows.push({
        id: imageId,
        visitId,
        categoryId: energy.id,
        imageUrl: "/shelf-demo.svg",
        processingStatus: ProcessingStatus.COMPLETED,
        progressStep: ProgressStep.COMPLETE,
        analyzerSource: AnalyzerSource.SEEDED,
        processedAt: new Date(visitedAt.getTime() + 90_000),
      });

      const recurringWeakStore =
        storeIndex === 4 || storeIndex === 13 || storeIndex === 21;
      for (const [productIndex, product] of northPeak.entries()) {
        const target = targetMap.get(`${store.id}:${product.id}`)!;
        let availabilityChance = 0.92;
        if (store.city === "Tampere" && product.sku.includes("ZER"))
          availabilityChance -= 0.42;
        if (store.city === "Helsinki" && product.sku.includes("MAN"))
          availabilityChance += 0.07;
        if (store.retailerIndex === 0) availabilityChance += 0.05;
        if (store.retailerIndex === 2) availabilityChance -= 0.09;
        if (recurringWeakStore) availabilityChance -= 0.28;
        const present = random() < availabilityChance;
        if (!present) continue;
        let facings = Math.max(
          1,
          target.targetFacings + Math.round(jitter(2.2)),
        );
        if (store.city === "Helsinki" && product.sku.includes("MAN"))
          facings += 1;
        if (recurringWeakStore) facings = 1;
        detectionRows.push({
          id: `det_${storeIndex}_${visitIndex}_np_${productIndex}`,
          shelfImageId: imageId,
          productId: product.id,
          confidence: 0.86 + random() * 0.13,
          bboxX: 0.04 + productIndex * 0.105,
          bboxY: 0.14 + (productIndex % 2) * 0.31,
          bboxWidth: 0.075 + Math.min(facings, 4) * 0.018,
          bboxHeight: 0.26,
          facingCount: facings,
        });
      }
      for (const [productIndex, product] of competitors.entries()) {
        const finalMonthBoost = daysAgo <= 30 ? 0.28 : 0;
        if (random() > 0.58 + finalMonthBoost) continue;
        const facings = 1 + Math.floor(random() * (daysAgo <= 30 ? 5 : 3));
        detectionRows.push({
          id: `det_${storeIndex}_${visitIndex}_co_${productIndex}`,
          shelfImageId: imageId,
          productId: product.id,
          confidence: 0.82 + random() * 0.17,
          bboxX: 0.05 + (productIndex % 7) * 0.13,
          bboxY: 0.53 + (productIndex % 2) * 0.2,
          bboxWidth: 0.065 + Math.min(facings, 4) * 0.015,
          bboxHeight: 0.2,
          facingCount: facings,
        });
      }
    }
  }
  await prisma.visit.createMany({ data: visitRows });
  await prisma.shelfImage.createMany({ data: imageRows });
  for (let index = 0; index < detectionRows.length; index += 1000) {
    await prisma.detection.createMany({
      data: detectionRows.slice(index, index + 1000),
    });
  }
  const zero330 = northPeak.find((product) => product.sku === "NP-ZER-330")!;
  const original330 = northPeak.find(
    (product) => product.sku === "NP-ORG-330",
  )!;
  const seededIssues = [
    {
      storeIndex: 8,
      productId: zero330.id,
      type: "OUT_OF_STOCK" as const,
      severity: "CRITICAL" as const,
      observed: 0,
      target: 4,
      count: 3,
      message: "NorthPeak Zero 330ml was not detected.",
    },
    {
      storeIndex: 9,
      productId: zero330.id,
      type: "ASSORTMENT_GAP" as const,
      severity: "HIGH" as const,
      observed: 0,
      target: 1,
      count: 3,
      message: "Required assortment product NorthPeak Zero 330ml is missing.",
    },
    {
      storeIndex: 10,
      productId: original330.id,
      type: "LOW_FACINGS" as const,
      severity: "HIGH" as const,
      observed: 3,
      target: 6,
      count: 4,
      message: "NorthPeak Original 330ml has 3 observed / 6 target facings.",
    },
  ];
  for (const definition of seededIssues) {
    const store = stores[definition.storeIndex]!;
    const sourceScanId = `scan_${String(definition.storeIndex).padStart(2, "0")}_12`;
    const issue = await prisma.issue.create({
      data: {
        dedupKey: `${store.id}:${definition.type}:product:${definition.productId}`,
        storeId: store.id,
        productId: definition.productId,
        categoryId: energy.id,
        sourceScanId,
        type: definition.type,
        severity: definition.severity,
        status: "OPEN",
        observedValue: definition.observed,
        targetValue: definition.target,
        firstSeenAt: new Date(
          anchor.getTime() - (definition.count - 1) * 7 * DAY,
        ),
        lastSeenAt: anchor,
        occurrenceCount: definition.count,
      },
    });
    for (let occurrence = 0; occurrence < definition.count; occurrence += 1) {
      const visitIndex = 12 - occurrence;
      await prisma.issueEvent.create({
        data: {
          issueId: issue.id,
          scanId: `scan_${String(definition.storeIndex).padStart(2, "0")}_${String(visitIndex).padStart(2, "0")}`,
          type: "DETECTED",
          observedValue: definition.observed,
          targetValue: definition.target,
          message: definition.message,
          createdAt: new Date(anchor.getTime() - occurrence * 7 * DAY),
        },
      });
    }
  }
  console.log(
    `Seeded ${stores.length} stores, ${visitRows.length} visits and ${detectionRows.length} detections.`,
  );
}

try {
  await main();
} catch (error: unknown) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
