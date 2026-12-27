import api from './client';

export const getMyProfile   = ()       => api.get('/profile');
export const updateProfile  = (data)   => api.put('/profile', data);
export const getUserProfile = (userId) => api.get(`/profile/${userId}`);

export const uploadProfilePhoto = async (imageUri) => {
  const formData = new FormData();
  const filename = imageUri.split('/').pop() || 'photo.jpg';
  const match = /\.(\w+)$/.exec(filename);
  const type = match ? `image/${match[1].toLowerCase()}` : 'image/jpeg';

  formData.append('photo', {
    uri: imageUri,
    name: filename,
    type,
  });

  return api.post('/profile/upload-photo', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export const deleteProfilePhoto = (photoUrl) =>
  api.delete('/profile/photo', { data: { photoUrl } });
