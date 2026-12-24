// ============================================================================
//  Garden settings (public metadata only; letters & secrets are encrypted).
//  Edit private letters, whispers, music links, and replyEndpoint inside
//  letters.private.js (gitignored), then run:
//    npm run encrypt
//  To restore letters.private.js from an encrypted config.js, run:
//    npm run decrypt
// ============================================================================

window.BOUQUET_CONFIG = {
  "pageTitle": "For My Love: a little garden",
  "headerEyebrow": "A Little Garden, Just For You",
  "headerSubtitle": "A bouquet for each occasion, with a letter tucked inside",
  "recipient": "My Love",
  "sender": "Yours Always",
  "monthsaries": {
    "since": "2026-09-06",
    "count": 12
  },
  "reply": {
    "label": "Send a heart back"
  },
  "encryption": {
    "v": 1,
    "kdf": "PBKDF2-SHA256",
    "iterations": 250000,
    "salt": "D9titqYQGx0MfC9iP1eRfA",
    "check": "v1.EjYewIxVXu1KwE9D.5kTWEGYy1R8Jd_eBPn1an4wOHQuvopmkBXPcreB3PJr_ISwL7w3odxU"
  },
  "bouquets": [
    {
      "id": "official-day",
      "occasion": "The Day We Became Official",
      "heading": "The day we became official, My Love",
      "opensOn": "2026-09-06",
      "flower": "rose",
      "hasSong": false,
      "sealed": "v1.Aidw_suWOjPs2IvW.kcxq4diG5XTlHSAc5O2OMFPIJbj3pGYq88XDVgWZIfk9aeY03DMFjeBa9LKFY8ytmfI3nckhUivVMtT2JkmT8_btlCaVyjuxg6efBH232elNdbB85yYzH4Pntzjgv5kWGhsd8r7dUjv2p3MpsKujOONpLJYAg2UM_tzm9wD4ihE7asQPQs7P7my_U5uqNAEY8ZBzenja4_rvXDLp1tdn_rioKKorvKnZitxVOlumP4za_CAGCjuAXk0xuIoaTTrpopdGs8vLwEt8Ig8pFo_YSCdvLMS3BK0wTFQb8GY_cy1DyJd1sqpfpOlsuVmCyQBOqj41ucX9-lMd6lZAjcJwq45uDUg6aW4O7JBtnYmCWQzWTm0CX7L2oTzhm_qy1TezZGLPIi_I-OtpbhCLKWJd4wORQ7bJp6XpZPjXJ2_kpyf7jPIbSWuNfYJIIw3PrMBQIbKd8juHUTaDmDBFrPUrfKjJKfztGaokg-2PRgsRlDap8b1NWJ7NgHAYR_iWfT_4q-H1RPYFT3I_XOjjKlbLSvqQTYRIGks4tDNp1nzA32fTxP-RZrKOZUiFYkdhzC5D-uwAH6_tVh6PyBwU6Plyl1CMYNXZg_R4nJufoOh_Ofwx2k0ckOGOlhlk2kTLlsJFLFAe8nVxz5ag02GlstXVFctUnW8mhyImxcpZnWioRwg0pFh9Lc0xV_LDlxlLKRw5QjtVSve8CFu2tQwGM5ricxgOMwBInbOe0C2xTFR88axNR4G4apVZKaTp7OSoSZCl_tkD1s51vfRrOrdU521HnoNF7BE3mjFXBCzbyMcBsNTSg0bhedCo9K-sj03NXQ"
    },
    {
      "id": "monthsary-1",
      "occasion": "1st Monthsary",
      "heading": "Happy 1st monthsary, My Love",
      "opensOn": "2026-10-06",
      "flower": "cosmos",
      "hasSong": false,
      "sealed": "v1.rPdqjQG3kFskvzmD.397FoIE2JBh5u29OaZyTSfcaN6UrCECg9F9V0aOh79l5TELOXhVkWvdZZsJ3SbT2fpUFzKfBX0iwPG-vmSwJ-cRQRiKlka7493IRHxQTAFRZp0VEJEkpwvZxkq-a923Y0nCHHyrB81par1IhqCRt_xnHDR7IDs0HWNBMevcjj9Dp8cxtPnWPgd2JdjRPS4Uo_Hf7RBhKdLpwNesy9uJGmJLo8payJ4-w-H5BOfnJ9Vk_rZfmqVRqiyKzFZZH_shodUZO0fATYKKj78nMO0wJuL504iUucdTujjeWg_A9ry-2ptU0NU4SI6GGL0nQuI_PHdTujfeOPy65f68XJyvQJOUH3mMaA7LDZx-nDrNlKZ_RwZce0l7PpcC95WXozlXjMQZNC-0AJO50javifUo1Yc1zOGBQjPmAOb_qLnkqp8es2MQapCq5MdUV2Fovk8DNFv1uNWKW2tZYpQ6BES4i0OhFYWT8uTU-7PNhIyxySQ7Pjmyo51FXJ665n3PmFT992jCqUtf-gofDa6XB8TEC_DUjA9HeLQjQoM3HW1WPfnCrUXNph2mF56vO8YrT0J1DNXUmKh0BPZ9j54dhWHfM69CGEYobB1x5xIwA1WvY9rRyTqPI8tBpolDGbwrhPP__f7uoYjDO7t2o2xlDwoQ77aA8wb_dC1hSHPAW4-LzvJXb_sDh_-Ug8zAtec0SmiXqaI-6fI3yEEnEcnUflqluL_rFSNTEkSRix04fzcK3oSxUw99n-lUEwPWxPTrqsARDa_ZHJZ14Z-814VWa0m0QLyWvnWpVG8NAa8kpXgmLKG2aaNmb1CZb6SYsloOaz63UKjE80g"
    },
    {
      "id": "monthsary-2",
      "occasion": "2nd Monthsary",
      "heading": "Happy 2nd monthsary, My Love",
      "opensOn": "2026-11-06",
      "flower": "chrysanthemum",
      "hasSong": false,
      "sealed": "v1.s84Rt0j2R3IZ6yOh.m7zp-ygg1VgyIIJKzjgq3vQM-jayXY7nANKY-sCG9xsbgnKe2lBH7sD_t6dwDqRzShEWRZQkK2UYO8WhaGX91_3cxXiGFG1QCiPoBW4EWdQgX5O88FvWiCw3Yz3sGutaJjDhj88F4GMyoqYWDbaEIw98CNmDC36Tz5x1nWsJy49QBVgq0Jc3JhIgm2fzeZvJ4TXfOeb9w7hGa21zmEymt8c_5WA8nharFwaqIFkYXWXFgT5qA5ZmKaSAlLGRh3SDMhOdnYmKYxjl516bi5Anjl1-vIvmzo79PTP4gBVofe33rYepeEsHOXDSyzyz6rEMoExNtPlYfxm5YHOzpq339iKZvuW2jUNsiU2JA5DmIG7UMIjIeoLvowulAl8s-5Qoqq4JKjctiF5VcfcBQJzfq5vyyGsLkS9umjVYOqqSFvM9dlFd8bguZYDoM0_SIXxKdKg2XtJoVbvc3zxEOSJrBubIlVnUaoVowgTZ_mEbb3qkAsxp_NxozcmX44SAkszqewlFE9acD4ex5YeotGDLT5rM4jwaJEfz-dyW_p-uWPF0QzvjTXMCuNY1EQZiiaQ9PHkFrrQTsPd5-m_xkbox3r3tASL86WibM5PIhrYDaF5T8PW2XdCsc0FBoKPKFwWpK17MUmsChu6drdINGdvXs2fJ9RDLUMLe-81SzU-5JMtDYcHP5RBVZjgcRGhK-qoGufHikwJR9BnW6NcdOsF8oDTYQfR4Z7QpcwgdOFFW7cV3_YYw98NrGWfrg-v77FUujQCHWTxNhBt5BTWTM-L4l-veCjkuoQQh4UVJVEc_RtBIwMMqbwkev8ZThDgJ2uyg0OKFYDw"
    },
    {
      "id": "monthsary-3",
      "occasion": "3rd Monthsary",
      "heading": "Happy 3rd monthsary, My Love",
      "opensOn": "2026-12-06",
      "flower": "narcissus",
      "hasSong": false,
      "sealed": "v1.tCPviROyyljLkj2m.vylPWxKyTUn7y2m6ezuBg8v1jLmxTAIb5yGIHXeVIa6qasU21RYMr3lYCB1QL6RcB-kErQLC26IBUIF4v2L132mycymfP4rG5vAHSmxwyGCWtDdKNEQGH1JRDPzBkeJ3wNoUbxHLr8n2eWgZfCe7wiF-T1OlBsArK38i0Ex4_WMKTnT_xGAZJYe2Cq9K5t12yL62HSy8QCpFVBL34HRbSMakoRmRYzQwsD406CS4O8kRKILlOi81kM9LNzbELYr2uSHUabDb08J9byG5FGjzMxUGuFdoKQftNz24YRbTZTD4CuPr79rqfCcTBC7mK3IjnoyhMT6QBhYLjdBAXCbzcYA7ioZClU9jHgjlfOAdLJeU8_G5VmRdsbRcqujjEYhqg_AjQuWGb4b0cyaM7TdENCVUERIjCksblXMJXZLAI6npsJAyBgOW_e9CMIUOvVzJEk7X5C7r5vrt-LUu9UKTKJGVVluxfRsVcqL7kUkWZvoFGqMj4Pn3uUU3fknGu-jJtDE_KQtzcqDPE-_WkQNsfzyp4zkApHOnC_Ay6yAopw6-x26rZfBufDxUfhm7LkyVyTVCgnXt70Oy1T1UWr5vKAvWHMFhoOgu5FAnhwWtPJ_-uH21HtngWp4FIIi6sDCVgzd_fO21XUpgqUCm6Ap-JxMo5LFLxbbgSsr-nLVBwcieOBlu3ilEVrE2T4sX0lPCaaAJlrw2ZcMqwjn3gVGwMaICo1pf6F8qZlk4-WM5jdGft4z1ve2jv9_o3k18Xz-lDQ"
    },
    {
      "id": "christmas",
      "occasion": "Christmas",
      "heading": "Merry Christmas, My Love",
      "opensOn": "2026-12-25",
      "flower": "poinsettia",
      "hasSong": false,
      "sealed": "v1.rE2ad4B4ddU7FXHq.CJYoZeBZOxXzsj2kQak3VCePsOB5cw6K7hCia6j0niofZsTSEfd-fLPreZU6CAKCbBpBD4FBidoL7V5v6niMr_5VMI8GwouqTUbt2XEOg62FiuBedV-ESa0j-YL7n_4J__YRl4RGoqmtibxv_dMj2MNecTtItP9aUzZXVZjVGIY60rrgZctf1NfYfCFcR9CRSY-7XeP_c8q3Qh7MGSPwF6de9o4e_c4iDPOtXazFWgn8_l-iwJZcmpQxk34wCNExuAxNTjg1T2HP5DZIy7VS8iwUIkqvEHFrSSJlmr8L43-s0CW_CatPLbNFxx3UlUBfPuPPUiZXcAW8kvPAi4KcYzstayEUvK5QDhezs7G401Z90wivmVKhVgGllipetNGZW6lQCojVgD3kNatlKdF1uuo0GBuDf3xutLxCykBeCDNJNX7YOx7B7rGBiaEMMxH6H7PPZxikN4Tk-N5jRte2MNDQlnovCfSdTFaYTeLKNf1CmXa5lBo6GE_iSRSsqNdTzi_aSALxTK51Uu_IQ4mIEFXUiK9ldUUaqiRtZwQLDrNvXqhOlPU-l0Y6HHM6oyNCz3tTF7AalEVHrK6UbgRxGooMVTYxqEiJti-huRtGdb1oC7a6JWknZUgO4xDhAibAP1-6d8ujpEP6tC6tx3Sz7aRZWxJTCYsLTByHQvYKVfFLUJnVxtKkcoNdKZ45z3zgUWGNZjyLue0WUlqhSmVfblnf2DMNVQ"
    },
    {
      "id": "birthday",
      "occasion": "Birthday",
      "heading": "Happy birthday, My Love",
      "opensOn": "2027-01-04",
      "flower": "lily",
      "hasSong": true,
      "sealed": "v1.a5lEeztwTysgNtKn.V1c6m0SvYBPgsDltRUREg40JdocWw4J9MIQsZA3d2l8vNL34Go_VhHcSF9HcQiQ8CLSRn6Vu90Ff_XuD1tE2dwUgFqo1xWbNUjWIf_RN2CJglbFShE2fF42JgxyuA18jGupsSG3Kaxt6p3OEvik3PeILBWgY6kZyRMntDW9dnLPWYNvMildwpdr5KcvantnNk-EeA5iK0JpWZnNfJHcHsxk9xFC4ROHVlJex8q4FKt-tYKJln_OoHOLw5QUFBbdV_IzgePFKom04tXCRzyfjuLGUHt1m4_GzAgZ5sQIfylgGC_ka6UgCwJT08WJDvtnWSeUV4VZwIhnMMrz5ZMyviUGohOBI1I9_EbXLH-27x91S3Iyar3cnyDLO_FmKcunbJrawZPJhjeq4RPE6sLxhz7yNIs3H634DVAdhOV3lp3GEpg2yWS_j2XMZ3PhPYAt-ZxUa_xoFbnPyNSXjHXLdJ6OyDbcWrcJIDJxCzq7NLacZQDnPS1cw2RoJP3ZoF3ahnR9HlP0Qp8_I5SDdfAcEYwOypolgWhzhtbPNXeAaw95Te3ojITxyY-w97hL641l2184rFogOxDo6aF8QM80n7rLtY5srKNg0VooqnPiKaP2tCVwF7X1_OszN746mzWyQKAe-eFvUW_Q85xfmtcLAaOh6RImir3-R5VTkrZm7jbRLKjhRNMmupEgiu5r3yuHGBQs8_OdFurrjenlagd_jjSsMbOH8KPLd-uara2THrvjn_u8X3Aqp6InAJeO-vtRWPN4nxYjn9uqn4XO1Zh0F7D-jdH-VGrMJKunPbeQ2mlvI3G5pWc74Ci9Q5Fb96knQ-0Y0kKE20Eje83FOHm6KWE7gGseRl455a8SCBhSyKPwvwanFyVB7vsUcqFjnGr2glTWaDDwOcfpU0JhYUZ039mr7LEG-pcmUAt5CINTAJEWrBwYPrx93AEjy2oDCi7K_2qtaJQcQdrgvFBzEedlYV32tY4OUfUegPJGy2d2PVI3D672aQE-Po7-t1LAB29adWhsFAQySHc61hylNFHNlHCVDTPdBFycgl3apdhbLfQzfSM8yrqyl9LC8f0S4LBpJi5rfnAp_k27VnHRMTFMhoZYSWDvEPNuhlN8-g_c1tF6OsLL2Lb8oC9_rBtth6iPE61APWZGE3pzJDE8Fj5ijU0VYbR6ZI88Tqa1SJ2Gc7HHQont9jK0XPONW0ClT0aG6AJ8ShkMgNrtzR8YAFMscoN1b_YWo_qEr50FcKL5dfGI4BSCyqdynMRxRrNWUnO4drCcx2_zEgjk36kNN17ftYJEEOz5PWsugyQzeO-QvM3RPIbMYXR1FoxHGSumQ1dg2dmakFwM4YdAaX1l32YiMWWGU4B2yh8XXtKjwywZioD8tsxO2pkFKwQW6zEW1LUBZ8WQfSOJ4Y2qiBv9Z6aGf1Zz3Sj73iopsiAWmdlWhKU03fPWw6H7BZM7ArEBxIbRxcAlWZ4bpsD-wYVBHaGf4byWePjBm6V5EKcrm11CiODLxHFGNRMm_3b2VIG_OWMubgOEOyBBtqGQYlW9X_uA1kV_G_JMbjgLAckFPmJxrTMV5WsDaC0WffMbDOIDlRYIHJvyA8h071SobVZmr6Th8nmrEXQlx8ppaIVqCVVwJmp9vkq8GL5J0fg5stYzUk5FdjLaq9lxMijD37B_-E0pGvW8SX3QCy1XN7Gy2wGmVjGEAix74DB-VCcr0ELmitlOKO6dTM9VYdsZrVPq98hL3B-2UBK_dG2RoZA088qZaWb8o--ZfES5j8NFlUm7qOqJcgDWP2mMozw7PbkpYNVLhtg2KrZ3Qn36XWW6rSWnVt8uMg_4AlkBfQfDEX9mXA4RjZkl3U8D9YjYpv7kqHm9tYxc7z9tYX1l9jbkJ1ThOm4AmE4HNYjNsQEG5Vz6WprxPs9QgxH52xsYtlETpUX0qGR3yl_0HlG3pUjTFxLDwOKDCYCRQOHFJzPBwoKd1GEx9h1rJ2dsU1IdF-Ho3r8pGkb8jHs7Ue_wul-xcDHh7wfei6n4g70WL-CUleHcJS6SD8AZ1uMwOdJW_oTXeVbR60rxEtuMT3n2kuuLgJr1zoKSaEXFV7CgWyp-PbqWDWAqra8-kwjjnr9W1PoeeE0SjjfWK3Mk"
    },
    {
      "id": "monthsary-4",
      "occasion": "4th Monthsary",
      "heading": "Happy 4th monthsary, My Love",
      "opensOn": "2027-01-06",
      "flower": "carnation",
      "hasSong": false,
      "sealed": "v1.qnCM1C-EKf5ZcwGN.7bE9o4jCL9uYdHhfCu1iJZGptBFIGYDg7rYND4ZT5SbGDsmDn8QZ6rApbocouVcu4-X3ibG91WNyBtgj5m0LxRakrYVFy3dD6JV03TTUhIXTaX7UXXMGxemtdunh7lU88oH1l0H47lOleUJOlZ4mJvduxotFhvs2QGRtx7NjWLJPyL3QE_Dkb6yQVzaQQ3ElbDMk21ZuUto1xXPhBZtoOg54bsKT8ubMlS1GITMVmMNC98fSJSr7fZRtu3EpP76gRQPqvadMZ-QnwDcqnQRhswgqHsER4ggxmz1ix4Ctk4sEcT_w9WArxQmmEnjYeSf0Im-mtArjElPHW5q6pxFqBIDSfurKILqyS7KsKnMFJL7m26mRapbB7X4d3M4tvjGeeleG1GJTP2FyDwAaAzKiUsYWSxCFcDCCFFUCaAds9aXvQOXhEs4mt6zhlGxOwgd9btxyOa-1yu3htOQbnEwCQZC5v8Ee59aTRO-MnKwh6dj4D5IQ-pPaE-4hwEPjztF6TjAxG_VHMItkRwwbfjtBhZt_NOtpTBPgBFVlrWrFXScixIYjN5fWm3eh_uqAEtz97N1eBMp2kGUgkE7x3u8L7cOWl5NSL-n6WviVe059mWTJJzDhiuy5uGsuEk5mUFtkLGXU5bTy58iTS_B4A5NXs2GSF16JCkPX4Ccy-k0wyf8WEWCX6SI4a1P83eSJqGQEHEs92sBzIpD_JM09VrUpzFG7VoKIfWYyM7bgParFD9StTxpaRBLCBjoju-hozd5CATmWWbxy-XeNv1ye3oyeYorxVUWwRw43ins2JtW04AQzGT2bFAi9UvJBAG15ecjSM0KtrA"
    },
    {
      "id": "valentines",
      "occasion": "Valentine's Day",
      "heading": "Happy Valentine's Day, My Love",
      "opensOn": "2027-02-14",
      "flower": "peony",
      "hasSong": false,
      "sealed": "v1.NEuY5XInVFSWy3l-.Fuu7Lnl9aQYzgsAnOtTTwRfFpBVAbbRpv3Erc7HeMpPu_aDTJS8q4sMLo2zjBRrERLWJxULfRUmW5zgnFobX25cxSB_rSCJJpF94wOkToNT4iLLVqS5lojE9zIXz-Hy1clKUSNEKCRi-aaIrkmBTVibM-u5ao59_zof0xqKFj33OpDA2GmukRop-hgeeX43ax2_p2flgwIC6JRv5jR3MuH1siHzxxKpiyliXyfEcs45hHcM2I908zkxGuaxG7QZCNbodb1vUIIQzuevDXdD7QvPkKQLUi3WTNNByUolfDzziTTWCaWKSqdrtVR72dUpPaO8Tibw2X-9pQ_Mds9JKguM3aXA0v75IWGO-_BA54ZDEAMTQBEsSWMRW0Ac5UJVNctHisdM3xZWMCtIddXZ7e__AAjM6iTmqQnSPLaAhgc0kKq4iu8ERVBZFbiNxaVASk53-7uAwyMnIrTeg3U-1RxUUE4rk5O1px4hH55rvFxzt6hF0_9q7XT00tS10BWaKeC2gczKId6HFtqbIyGF6XfEc3mgLRTFgvhwYkfCIDFLjn8T-H9LRY4FZJTztLQqNaZG5ERYqj4wfq89xoi7WQIW8g7gpP6f8YovsWq6MM0MIjz7SiEim4hlVN8F6K9ztiEXtnaG1cnzxdtzyGSx8T9ExUl3b7iYwn6pYXr58xWuZcOyHWgp2EpHJY7mVHZ08BIbLij1tuVv8VwQbc9SuhZeaATp033IsQYITwnrP7Y1O_lB6Tjc_i-BC647Iq2baYdZiEaOxwzAvPlZwjIAyVqdVlTfrJVCvQ9awWlbPhOPavmMZq5OIiCmU"
    }
  ]
};
