import { api } from './api'
import type {
  SocialComment,
  SocialCommentPage,
  SocialFeed,
  SocialLikeResult,
  SocialMedia,
  SocialPost,
} from '../types/api'

export const socialApi = {
  feed(cursor: string | null = null) {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''
    return api.get<SocialFeed>(`/social/feed${query}`)
  },

  hotPosts() {
    return api.get<SocialPost[]>('/social/hot')
  },

  uploadImage(file: File) {
    const form = new FormData()
    form.append('file', file)
    return api.upload<SocialMedia>('/social/media', form)
  },

  createPost(payload: {
    content: string | null
    link_url: string | null
    media_ids: string[]
  }) {
    return api.post<SocialPost>('/social/posts', payload)
  },

  deletePost(postId: string) {
    return api.delete<void>(`/social/posts/${postId}`)
  },

  likePost(postId: string) {
    return api.post<SocialLikeResult>(`/social/posts/${postId}/like`)
  },

  unlikePost(postId: string) {
    return api.delete<SocialLikeResult>(`/social/posts/${postId}/like`)
  },

  comments(postId: string, cursor: string | null = null) {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''
    return api.get<SocialCommentPage>(`/social/posts/${postId}/comments${query}`)
  },

  createComment(postId: string, payload: {
    content: string
    reply_to_comment_id: string | null
  }) {
    return api.post<SocialComment>(`/social/posts/${postId}/comments`, payload)
  },

  deleteComment(commentId: string) {
    return api.delete<void>(`/social/comments/${commentId}`)
  },

  hiddenPosts() {
    return api.get<SocialPost[]>('/admin/social/hidden-posts')
  },

  setPostHidden(postId: string, hidden: boolean, reason?: string) {
    return api.patch<SocialPost>(`/admin/social/posts/${postId}/visibility`, {
      hidden,
      reason: reason || null,
    })
  },

  setCommentHidden(commentId: string, hidden: boolean, reason?: string) {
    return api.patch<SocialComment>(`/admin/social/comments/${commentId}/visibility`, {
      hidden,
      reason: reason || null,
    })
  },
}
