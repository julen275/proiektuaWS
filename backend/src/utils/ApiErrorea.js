// Errore kontrolatuak: errore-middleware zentralizatuak egoera-kodea eta formatua
// hemendik hartzen ditu. Bestelako errore guztiak 500 gisa erantzuten dira.
export default class ApiErrorea extends Error {
  constructor(egoera, kodea, mezua, xehetasunak = undefined) {
    super(mezua);
    this.name = 'ApiErrorea';
    this.egoera = egoera;
    this.kodea = kodea;
    this.xehetasunak = xehetasunak;
  }

  static baliogabea(mezua = 'Datu baliogabeak', xehetasunak) {
    return new ApiErrorea(400, 'VALIDATION_ERROR', mezua, xehetasunak);
  }

  static ezAurkitua(mezua = 'Ez da baliabidea aurkitu') {
    return new ApiErrorea(404, 'NOT_FOUND', mezua);
  }
}
