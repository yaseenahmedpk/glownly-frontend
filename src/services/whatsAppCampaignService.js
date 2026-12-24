import API from "./api";

// Advertisements → WhatsApp Campaigns: WhatsApp messages from the super admin
// to pending (unregistered) customers, about their last visit at each business.
const BASE_URL = "/v1/admin/super-admin/whatsapp-campaigns";

export const CAMPAIGN_STATUSES = ["sending", "completed", "cancelled"];

/** The template and the filter choices (businesses and branches with pending customers). */
export const getCampaignOptions = () => API.get(`${BASE_URL}/options`);

/** How many customers the filters reach, with a few of them and their message. */
export const previewCampaign = (filters) => API.post(`${BASE_URL}/preview`, filters);

export const getCampaigns = (params) => API.get(BASE_URL, { params });

/** Creates the campaign and starts sending it: `{ name, ...filters }`. */
export const createCampaign = (payload) => API.post(BASE_URL, payload);

export const getCampaign = (id) => API.get(`${BASE_URL}/${id}`);

export const getCampaignRecipients = (id, params) => API.get(`${BASE_URL}/${id}/recipients`, { params });

/** Stops a campaign that is sending: its queued messages are not sent. */
export const cancelCampaign = (id) => API.post(`${BASE_URL}/${id}/cancel`);
