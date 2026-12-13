import API from "./api";

export const getBusinesses = (filter = {}) =>
  API.get("/v1/businesses", {
    params: filter,
  });

export const updateBusinessStatus = (id, status) =>
  API.patch(`/v1/businesses/${id}/status`, { status });

export const deleteBusiness = (id) => API.delete(`/v1/businesses/${id}`);