export const getUserProgressKey = (contentType, babId, subBabId = null) => (
  `${contentType}:${contentType === "sub_bab" ? subBabId : babId}`
);
