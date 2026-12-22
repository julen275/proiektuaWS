// 1. middleware-a: eskaera bakoitza erregistratzen du (metodoa, bidea, egoera eta erantzun-denbora).
export default function erregistroa(req, res, next) {
  const hasiera = process.hrtime.bigint();

  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - hasiera) / 1e6;
    console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(1)} ms`);
  });

  next();
}
