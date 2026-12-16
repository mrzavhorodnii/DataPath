import { test } from "node:test";
import assert from "node:assert/strict";
import { binomPmf, chi2Cdf, expPdf, lognormPdf, makeRng, normCdf, normInv, poissonPmf, powerForN, randn, sampleSizePerGroup, srmTest, zTestProportions } from "../lib/stats/core";

const close = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

// Еталонні значення обчислено в scipy.stats.
test("нормальний розподіл: Φ і квантилі", () => {
  close(normCdf(1.96), 0.9750021048517795);
  close(normInv(0.975), 1.959963984540054);
  close(normInv(0.8), 0.8416212335729143);
  close(normInv(0.001), -3.090232306167813);
  close(normCdf(normInv(0.37)), 0.37);
});

test("біноміальний, Пуассона, експоненційний, логнормальний", () => {
  close(binomPmf(3, 10, 0.5), 0.1171875);
  close(poissonPmf(2, 3), 0.22404180765538775);
  close(expPdf(1.5, 2), 0.09957413673572789);
  close(lognormPdf(2, 1, 0.5), 0.33046456598348395);
  close(chi2Cdf(3, 1), 0.9167354833364496, 1e-9);
});

test("z-тест на даних ShopFlow збігається з SQL і Pandas", () => {
  const t = zTestProportions(1591, 180, 1609, 225);
  close(t.z, 2.27, 0.01);
  close(t.p, 0.0231, 0.0005);
  close(t.ci[0] * 100, 0.37, 0.02);
  close(t.ci[1] * 100, 4.97, 0.02);
  const banner = zTestProportions(1386, 135, 1214, 125);
  close(banner.p, 0.637, 0.002);
});

test("SRM: перекошена вибірка", () => {
  close(srmTest([1386, 1214]).p, 0.00074, 0.00002);
  close(srmTest([1591, 1609]).p, 0.7503, 0.0005);
});

test("розмір вибірки і потужність узгоджені", () => {
  assert.equal(sampleSizePerGroup(0.1, 0.12), 3841);
  close(powerForN(5000, 0.1, 0.12), 0.8918973515970158, 1e-9);
  assert.ok(powerForN(sampleSizePerGroup(0.1, 0.12), 0.1, 0.12) >= 0.8);
});

test("генератор детермінований і схожий на нормальний", () => {
  const a = makeRng(7);
  const b = makeRng(7);
  assert.equal(a(), b());
  const rng = makeRng(1);
  const xs = Array.from({ length: 20000 }, () => randn(rng));
  const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / xs.length);
  close(mean, 0, 0.03);
  close(sd, 1, 0.03);
});
