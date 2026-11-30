import API from "./api";

const BASE_URL = "/v1/admin/blogs";
const MULTIPART = { headers: { "Content-Type": "multipart/form-data" } };

export const getBlogs = () => API.get(BASE_URL);

export const getBlog = (id) => API.get(`${BASE_URL}/${id}`);

export const storeBlog = (formData) => API.post(BASE_URL, formData, MULTIPART);

// PHP only parses multipart bodies on POST, so the PUT method is spoofed.
export const updateBlog = (id, formData) => {
  formData.set("_method", "PUT");
  return API.post(`${BASE_URL}/${id}`, formData, MULTIPART);
};

export const updateBlogStatus = (id, status) =>
  API.patch(`${BASE_URL}/${id}/status`, { status });

export const deleteBlog = (id) => API.delete(`${BASE_URL}/${id}`);
