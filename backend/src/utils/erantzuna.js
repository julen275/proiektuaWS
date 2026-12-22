// Erantzun arrakastatsuen formatu koherentea: { success, data, message }
export function arrakasta(res, data, message = 'Eragiketa ondo egin da', egoera = 200) {
  return res.status(egoera).json({ success: true, data, message });
}
