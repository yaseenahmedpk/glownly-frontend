import API from "./api";

const MULTIPART = { headers: { "Content-Type": "multipart/form-data" } };
const url = (branchId, path = "") => `/v1/branches/${branchId}/listing${path}`;
const imageForm = (image) => {
  const formData = new FormData();
  formData.append("image", image, image.type === "image/png" ? "image.png" : "image.jpg");
  return formData;
};

// Every call answers with the whole listing in `data.data`.
export const getBranchListing = (branchId) => API.get(url(branchId));
export const saveBranchListing = (branchId, data) => API.put(url(branchId), data);
export const submitBranchListing = (branchId) => API.post(url(branchId, "/submit"));
export const addBranchPhoto = (branchId, image) => API.post(url(branchId, "/photos"), imageForm(image), MULTIPART);
export const setBranchCover = (branchId, photoId) => API.put(url(branchId, `/photos/${photoId}/cover`));
export const deleteBranchPhoto = (branchId, photoId) => API.delete(url(branchId, `/photos/${photoId}`));
export const saveListingLogo = (branchId, image) => API.post(url(branchId, "/logo"), imageForm(image), MULTIPART);
export const pauseBranchListing = (branchId) => API.post(url(branchId, "/pause"));
export const resumeBranchListing = (branchId) => API.post(url(branchId, "/resume"));
