// Bilduma MongoDBn dago: metodo bakoitza APIko bide bati dagokio
class bildumaStorage {
  static async itemBezalaLortu() {
    const zerrenda = await apiDeia('bilduma');
    return zerrenda.map(u => Object.assign(new Item(u.item), {
      bildumaId: u._id,
      balorazioa: u.rating ?? null,
      iruzkina: u.comment ?? '',
      gordetakoData: u.dateSaved
    }));
  }

  static async denakLortu() {
    return (await bildumaStorage.itemBezalaLortu()).map(i => i.toStorageObject());
  }

  static gorde(item) {
    return apiDeia('bilduma', { method: 'POST', body: {
      itemId: item._id, rating: item.balorazioa ?? undefined, comment: item.iruzkina } });
  }

  static eguneratu(item) {
    return apiDeia(`bilduma/${item.bildumaId}`, { method: 'PATCH', body: {
      rating: item.balorazioa, comment: item.iruzkina } });
  }

  static ezabatu(bildumaId) {
    return apiDeia(`bilduma/${bildumaId}`, { method: 'DELETE' });
  }

  static hustu() {
    return apiDeia('bilduma', { method: 'DELETE' });
  }
}
