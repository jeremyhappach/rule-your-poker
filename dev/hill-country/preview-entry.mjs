import {mountGolf} from './client.mjs'
import {guestSound} from './preview-audio.mjs'
document.body.id='hillview'
mountGolf(document.body,null,guestSound)
