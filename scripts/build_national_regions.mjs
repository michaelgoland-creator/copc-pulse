import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSyntheticIndicators } from '../src/utils/nationalIndicators.js';

const ADMIN_COMMIT = 'd68e8d5516f969d1905d0b2940f20034becb0db7';
const POPULATION_COMMIT = '51994c566f7fe1f02331bc9ffdedd0552aa4a43c';
const ADMIN_URL = `https://raw.githubusercontent.com/cahyadsn/wilayah/${ADMIN_COMMIT}/db/wilayah.sql`;
const POPULATION_URL = `https://raw.githubusercontent.com/cahyadsn/wilayah/${POPULATION_COMMIT}/db/wilayah_penduduk.sql`;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT_DIR = path.join(ROOT, 'public', 'data', 'national');

async function fetchText(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not download ${url} (HTTP ${response.status}).`);
  }
  return response.text();
}

function parseAdminRows(sql) {
  return [...sql.matchAll(/\('((?:''|[^'])*)','((?:''|[^'])*)'\)/g)].map(
    ([, rawCode, rawName]) => ({
      code: rawCode,
      name: rawName.replaceAll("''", "'"),
      level: rawCode.split('.').length,
    }),
  );
}

function parsePopulationRows(sql) {
  return [...sql.matchAll(
    /\(\s*'([^']+)'\s*,\s*'((?:''|[^'])*)'\s*,\s*'(\d+)'\s*,\s*'(\d+)'\s*,\s*'(\d+)'\s*\)/g,
  )].map(([, code, rawName, , , total]) => ({
    code,
    name: rawName.replaceAll("''", "'"),
    population: Number(total),
  }));
}

function hashUnit(value) {
  let hash = 2166136261;
  for (const character of value) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  }
  return (hash >>> 0) / 4294967296;
}

function allocatePopulation(total, children, weightFor) {
  if (children.length === 0) {
    throw new Error('Cannot distribute population to an empty list of regions.');
  }

  const weights = children.map((child) => Math.max(weightFor(child), 0.000001));
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
  const shares = children.map((child, index) => {
    const raw = (total * weights[index]) / weightTotal;
    return { child, value: Math.floor(raw), remainder: raw - Math.floor(raw) };
  });
  let remaining = total - shares.reduce((sum, share) => sum + share.value, 0);

  shares.sort(
    (a, b) =>
      b.remainder - a.remainder || a.child.code.localeCompare(b.child.code),
  );
  for (let index = 0; remaining > 0; index += 1, remaining -= 1) {
    shares[index % shares.length].value += 1;
  }

  return new Map(shares.map(({ child, value }) => [child.code, value]));
}

function createChildrenMap(rows) {
  const childrenByParent = new Map();
  for (const row of rows) {
    const parentCode = row.code.split('.').slice(0, -1).join('.');
    if (!parentCode) continue;
    const children = childrenByParent.get(parentCode) ?? [];
    children.push(row);
    childrenByParent.set(parentCode, children);
  }
  return childrenByParent;
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${expected}, received ${actual}.`);
  }
}

function aggregateRegencyIndicators(districts) {
  const weightedTotals = {
    htnPrevPct: 0,
    diabetesPrevPct: 0,
    undiagnosedGapPct: 0,
    povertyRatePct: 0,
    distanceKm: 0,
    posbinduCoveragePct: 0,
  };
  let population = 0;
  let simulatedHighRiskN = 0;

  for (const district of districts) {
    for (const village of district.villages) {
      const indicators = createSyntheticIndicators(village.code);
      population += village.population;
      simulatedHighRiskN += Math.round(
        village.population * Number(indicators.targetHighRiskPrev.toFixed(5)),
      );
      for (const key of Object.keys(weightedTotals)) {
        weightedTotals[key] += indicators[key] * village.population;
      }
    }
  }

  if (population === 0) {
    throw new Error('Cannot aggregate indicators for a zero-population regency.');
  }

  return {
    population,
    simulatedHighRiskN,
    htnPrevPct: weightedTotals.htnPrevPct / population,
    diabetesPrevPct: weightedTotals.diabetesPrevPct / population,
    undiagnosedGapPct: weightedTotals.undiagnosedGapPct / population,
    povertyRatePct: weightedTotals.povertyRatePct / population,
    distanceKm: weightedTotals.distanceKm / population,
    posbinduCoveragePct: weightedTotals.posbinduCoveragePct / population,
  };
}

async function main() {
  const [adminSql, populationSql] = await Promise.all([
    fetchText(ADMIN_URL),
    fetchText(POPULATION_URL),
  ]);
  const adminRows = parseAdminRows(adminSql);
  const populationRows = parsePopulationRows(populationSql);
  const populationByCode = new Map(
    populationRows.map((row) => [row.code, row.population]),
  );
  const adminByCode = new Map(adminRows.map((row) => [row.code, row]));
  const childrenByParent = createChildrenMap(adminRows);

  if (adminByCode.size !== adminRows.length) {
    throw new Error('Administrative source contains duplicate region codes.');
  }
  if (populationByCode.size !== populationRows.length) {
    throw new Error('Population source contains duplicate region codes.');
  }

  const provinces = adminRows
    .filter((row) => row.level === 1)
    .sort((a, b) => a.code.localeCompare(b.code));
  const regencies = adminRows
    .filter((row) => row.level === 2)
    .sort((a, b) => a.code.localeCompare(b.code));
  assertEqual(
    populationByCode.size,
    provinces.length + regencies.length + 1,
    'Population source must contain country, province, and regency totals',
  );
  const countryPopulation = populationByCode.get('0');
  if (countryPopulation === undefined) {
    throw new Error('Population source does not contain the Indonesia total.');
  }

  const provincePopulationTotal = provinces.reduce((sum, province) => {
    const population = populationByCode.get(province.code);
    if (population === undefined) {
      throw new Error(`Missing official population for ${province.code}.`);
    }
    return sum + population;
  }, 0);
  assertEqual(
    provincePopulationTotal,
    countryPopulation,
    'National population total does not equal the sum of provinces',
  );

  for (const province of provinces) {
    const regencyTotal = (childrenByParent.get(province.code) ?? []).reduce(
      (sum, regency) => sum + populationByCode.get(regency.code),
      0,
    );
    assertEqual(
      regencyTotal,
      populationByCode.get(province.code),
      `Regency totals for province ${province.code}`,
    );
  }

  for (const row of populationRows) {
    if (row.code !== '0' && !adminByCode.has(row.code)) {
      throw new Error(`Population source has unmatched region code ${row.code}.`);
    }
  }

  for (const region of adminRows) {
    if (region.level > 1) {
      const parentCode = region.code.split('.').slice(0, -1).join('.');
      if (!adminByCode.has(parentCode)) {
        throw new Error(`Missing parent region ${parentCode} for ${region.code}.`);
      }
    }
    if (region.level <= 2 && !populationByCode.has(region.code)) {
      throw new Error(`Missing official population for ${region.code}.`);
    }
  }

  const metadata = {
    administrativeSource: 'Kepmendagri No. 300.2.2-2138 Tahun 2025',
    administrativeSourceUrl: `https://github.com/cahyadsn/wilayah/blob/${ADMIN_COMMIT}/db/wilayah.sql`,
    populationSourceUrl: `https://github.com/cahyadsn/wilayah/blob/${POPULATION_COMMIT}/db/wilayah_penduduk.sql`,
    sourceLicense: 'MIT; see data/NATIONAL_DATA_ATTRIBUTION.txt',
    populationCoverage:
      'Official source totals are available for Indonesia, provinces, and regencies/cities. District and village totals are simulated distributions that preserve each parent total.',
    healthAndEconomicIndicators:
      'Synthetic demonstration values; not official BPS or local health measurements.',
    countryPopulation,
    provinceCount: provinces.length,
    regencyCount: regencies.length,
    districtCount: adminRows.filter((row) => row.level === 3).length,
    villageCount: adminRows.filter((row) => row.level === 4).length,
  };

  await mkdir(path.join(OUTPUT_DIR, 'regencies'), { recursive: true });

  const provinceIndex = {
    metadata,
    provinces: provinces.map((province) => ({
      code: province.code,
      name: province.name,
      population: populationByCode.get(province.code),
      regencies: (childrenByParent.get(province.code) ?? [])
        .sort((a, b) => a.code.localeCompare(b.code))
        .map((regency) => ({
          code: regency.code,
          name: regency.name,
          population: populationByCode.get(regency.code),
        })),
    })),
  };
  await writeFile(
    path.join(OUTPUT_DIR, 'region_index.json'),
    `${JSON.stringify(provinceIndex)}\n`,
    'utf8',
  );

  const summaryRecords = [];
  for (const regency of regencies) {
    const districts = [...(childrenByParent.get(regency.code) ?? [])].sort(
      (a, b) => a.code.localeCompare(b.code),
    );
    if (districts.length === 0) {
      throw new Error(`Regency ${regency.code} has no districts.`);
    }

    const districtPopulations = allocatePopulation(
      populationByCode.get(regency.code),
      districts,
      (district) => {
        const villageCount = (childrenByParent.get(district.code) ?? []).length;
        if (villageCount === 0) {
          throw new Error(`District ${district.code} has no villages.`);
        }
        return Math.sqrt(villageCount) * (0.8 + hashUnit(district.code) * 0.4);
      },
    );

    const districtRecords = districts.map((district) => {
      const villages = [...(childrenByParent.get(district.code) ?? [])].sort(
        (a, b) => a.code.localeCompare(b.code),
      );
      const districtPopulation = districtPopulations.get(district.code);
      const villagePopulations = allocatePopulation(
        districtPopulation,
        villages,
        (village) => {
          const localCode = village.code.split('.').at(-1) ?? '';
          const settlementFactor = localCode.startsWith('1')
            ? 1.25
            : localCode.startsWith('2')
              ? 0.85
              : 1;
          return settlementFactor * (0.65 + hashUnit(village.code) * 0.7);
        },
      );
      const villageRecords = villages.map((village) => {
        const localCode = village.code.split('.').at(-1) ?? '';
        const settlementType = localCode.startsWith('1')
          ? 'Kelurahan'
          : localCode.startsWith('2')
            ? 'Desa'
            : 'Tidak diketahui';
        return {
          code: village.code,
          name: village.name,
          population: villagePopulations.get(village.code),
          populationOrigin: 'simulasi',
          settlementType,
        };
      });

      assertEqual(
        villageRecords.reduce((sum, village) => sum + village.population, 0),
        districtPopulation,
        `Village totals for district ${district.code}`,
      );

      return {
        code: district.code,
        name: district.name,
        population: districtPopulation,
        populationOrigin: 'simulasi',
        villages: villageRecords,
      };
    });

    assertEqual(
      districtRecords.reduce((sum, district) => sum + district.population, 0),
      populationByCode.get(regency.code),
      `District totals for regency ${regency.code}`,
    );

    const aggregate = aggregateRegencyIndicators(districtRecords);
    assertEqual(
      aggregate.population,
      populationByCode.get(regency.code),
      `Weighted population for regency ${regency.code}`,
    );
    const provinceCode = regency.code.split('.')[0];
    const province = adminByCode.get(provinceCode);
    if (!province) {
      throw new Error(`Missing province ${provinceCode} for ${regency.code}.`);
    }
    summaryRecords.push({
      code: regency.code,
      name: regency.name,
      provinceCode,
      provinceName: province.name,
      ...aggregate,
    });

    const document = {
      regency: {
        code: regency.code,
        name: regency.name,
        population: populationByCode.get(regency.code),
        populationOrigin: 'source',
      },
      districts: districtRecords,
    };
    await writeFile(
      path.join(OUTPUT_DIR, 'regencies', `${regency.code}.json`),
      `${JSON.stringify(document)}\n`,
      'utf8',
    );
  }

  assertEqual(
    summaryRecords.reduce((sum, record) => sum + record.population, 0),
    countryPopulation,
    'National regency population total',
  );
  await writeFile(
    path.join(OUTPUT_DIR, 'regency_summary.json'),
    `${JSON.stringify({
      metadata: {
        countryPopulation,
        provinceCount: provinces.length,
        regencyCount: summaryRecords.length,
        populationNote:
          'Regency/city population is taken from the 2025 aggregate source table.',
        indicatorNote:
          'Health, access, and economic indicators are synthetic village values aggregated using synthetic population weights.',
      },
      regencies: summaryRecords,
    })}\n`,
    'utf8',
  );

  console.log(
    `Wrote national region index, summary, and ${regencies.length} regency files. ` +
      `${metadata.villageCount.toLocaleString('id-ID')} villages; ` +
      `${countryPopulation.toLocaleString('id-ID')} population at country level.`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
