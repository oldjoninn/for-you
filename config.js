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
    "salt": "4pf4Sk7EyL-H4NQ4b5xZOg",
    "check": "v1.7RzXTRYlD35ItnKi.A6JSsGkFGC7RkP3MezR5cHLNNvAGGNOCR_r9_yPIMlpSaLO6NKTZ5pM"
  },
  "bouquets": [
    {
      "id": "official-day",
      "occasion": "The Day We Became Official",
      "heading": "The day we became official, My Love",
      "opensOn": "2026-09-06",
      "flower": "rose",
      "hasSong": false,
      "sealed": "v1.zSVUWmLP938TRBtb.fReEsFv4LLgb8z4P0De9dpscXCesu05zuJqyUwZykhzYRC-9doOmqPDFo739ThrN7BIw5IRgiXuod2jPz5-uX18SSClzPGQR_WvGablOOfEmSeYUZ4sv00wxWTBxG506LKCGttuy6YwYKtuaggfzzA4V8xa7fg9uD76IO6z4ngSQKJga-l6Zs8_Js0dABNUvN8r9sjcVVw4asVnWjo0PqqVSF6BeQMb3Ha6x0Hu4s9UIIy3EySklISt24vg4qAblzIUj2RXEKZ8N2woafdYBVBKci7IuKDSzUNShW3wKKTmLkN9YrXtc_8mv-PT6EaYHrvijm7yYnvIoaPWgoWcgJyN5tr_VR2kbK7Bc5kAWMXju5xIlts1thlZk4DNcTgoCVVvDIVHtJVx1C16ZyjZFDkaU75cH4CRJxGJly3b7HUv3tnuQMUt-ybVH-IQBhsLRh2geGzvaVHLRJhK2pwmch1Ye_w_zExZ1DLi23_JUuLXM3FylbwRrLsLO22syAe_NdFWNF9iEVqlj4sOX9Wu7_h7b8JWNA_mlvrcI1GYz-4Zf278c23kiFCuxFGbWchmoAv5E-i2w3baEcOqvklUpnmNePzq_RCOplnzwugIJZRVTi2RrlQi3RlcfFU0_1aualCKiOibJ1P8WJPFmkl4D3T-hdxb6QD3kndD_U32IRD5OqivcUGoAncKCMNqFR1jscPVK31VJldK9QAUc_GwdmfWHPcqQx5Kdew7Bn-EwM9oFCdyyDle4e9JPF-gs53YLh3Dd9w1pGYHSSkaiMRGNceOWeLYXC1ugNHsuAk6Nx9way4StQF_txH_Qr1KRRA"
    },
    {
      "id": "monthsary-1",
      "occasion": "1st Monthsary",
      "heading": "Happy 1st monthsary, My Love",
      "opensOn": "2026-10-06",
      "flower": "cosmos",
      "hasSong": false,
      "sealed": "v1.sP27lZRoC8gFE2gG.EWpB8S_ewWdzpUxCCxef1YtPKdx6nnQnXId6u1WoXmGew6tmwO_1uYdgbHhfLHhinxvgGufhTnvs0IyEV8hHnAtqmbWPsGTruL_FGiLcuJBiaa7VpDUsQn2gCua9KMdG95tYouMWNOICeX-4q9Bp4QZYW6MAePTElYMBFrJ_krE1WG2MqQ13ngOzl4ImZp_Lt8jBr4tJEb9W42xe0AASWVGQ1aLX6cK1dYDU6sJMxtLYYsvvqLlCeOLLPrNucJAZUIFN0EY9lByQFBPQUBSiFM6P6g6zSJXl1JT-zCqr28eNy_EQ8ZKVympk1kDHrQFtSQiHdHYrykWtalEs-IszSVlJaiip6v3x6mMaWPRpOAekHbumZkAiE92ECSfAQdn8t5MCX-DV2f10C2H7_3RkIOznyQMgwEeOs7Ti0-bVcH8NJk6_vxVxk_VqqqRQCjG-tLuP8gC6pIogCRsvxCuAQAyEbyNKaCupIzg5x5NeHVB_31_zVRF40tIkpEVcCrAxipdH0XsrQtV0WAnyjhuj2PYjKXqcvWIkNSxry9SwKEz6gttXg2S_N1wNpnhUiIj_62zP5fbkgOH0_VxsfLQ8jWS-zQs16W8AE75c_DdOlHxENo5mEOmO_HYWKWkpZMo6W-uYeChGa6P7kSpeu8-vhnT-NjzUrtHTRnMYa099Vo833mBPO3DDOoBJD_fktIzaMnXl0vx0AAFeQDGdShbrZOqLUdHtdvYNa9EQIaDuMNqDux_fUmquj_PMV8kuMqnsAYO9Q6FKxjKCYKvjaWU4b4bq8p_eBZBX7S61Ax3TqnIQBwqcY6C6uEbdnm1OYygOxATfkw"
    },
    {
      "id": "monthsary-2",
      "occasion": "2nd Monthsary",
      "heading": "Happy 2nd monthsary, My Love",
      "opensOn": "2026-11-06",
      "flower": "chrysanthemum",
      "hasSong": false,
      "sealed": "v1.ZFxf0kIETMjrD-5j.kFCbuNZPq5JlHLRyR7qggwZfTdlNXycDVVuBz9mbLTWy67alMqHPn1jd4WypFlodEB4DmE5f-h2LnjNtM7j3LIYz-HHGYKogRmOEADwJQMQSkMqDNiOxUeLvuLw8xM0GQWK_mA6kQqhtM_pmlN5b7yzelxjv0UwG3-cgyF77nkVcE6k5-kuoV01YMYER5ivHHLbd0tkeVwX5tXMVaoYDelSWHNbKbnu7Xs-TCuDaS_c8MMu155-uCm3d60Rbsbkt4_Cg6Nn3s7MGDh4H2peplY6vmuawYTTio5OSBzqc2dxzAPe94mY5bBWiOGc7TVaDJs_cGuCtLGjk3ZwKTzuxI-LrrtkN3Ng3FPykSQH0R0lQ2dVosgl_HGmcX1SFgmxGn8I6qmVd1Zay-y4m_shnrjeUQ74rYp8Xnty7cU-Ajy2ZgPXXfbGyBceAa8Kw5cdZ0LAN8ohsCDeeQzo9gWGDNqqgYe0eZLZBfu_4TGrUDBs6B3WKqvM3i9PNEngzRAyYO-ZYrP5bome5DUTog-6ZJJHIMPO13FPLDU9BuhNV6yVDuydxik43MzzUUo300OV6jkV0oytDTPikMjWbBvxelztBo64cGNWbcNG6HSvGUyMoi6e7VZ8MG5QJAKODBTlZ1IKAWFpE0-5zN5mOuI68bQ9BRDyH2lDmbG6tK4Nuetg5XhTts_sBS4WyoCamHmmmwXzPl9V_wtva2ZGfFb8J4oWOo2rEmusKZ-qGVunYLzDbOnkQ_y92aqRmMJZXmhbx8Yd5a0-ep9IPxC756B6TS58-zWAQre2-tAOkTWhSqY2tcsrFp6FP1AugKhhpwc5FMp1qvKk"
    },
    {
      "id": "monthsary-3",
      "occasion": "3rd Monthsary",
      "heading": "Happy 3rd monthsary, My Love",
      "opensOn": "2026-12-06",
      "flower": "narcissus",
      "hasSong": false,
      "sealed": "v1.uZWfIA-UR3vnjFGG._UvxfzBeRv4Tt957hUJYaQWQTpI1Pkg4NQE0EjaBJb6l2bXon6FKB4WhIkneTiB1HPci3KQd4aZQnJXafEm8lRKp0CKIBObmN0LPZVUGmNGrRW9fB0N-9o42RbYSgJ3e7aFaftFutwf9xovMmuc0FXue1fi3hQfJzPIjTZZdtyLUO_8hVtGPHkvgvXeB23UVXYPZgqvH1x4ug40KOBt2Lx3WPmxfwgkRzSVuDDTd86gG9iqohc5gvUv8Z8xYh0Gre-R4oFW9AM5eRQKlp4xk0huCYQ3u_SxbCdIEt5i-DC5rqxXVFAdAZJmxk68LoNndc1saf6Q1nClME9WAm6kA2EJZt_hMMXnzd_3soYNt4VBUVx0iE3VRUSoZ_F1CcMc6EjOmtl_m2c5NPlxwZuRwhz2hKPbDTPYnJQnl9hRxXqCCIT6-zRjXWXiPknQMaZX4t9y3TdxZ6g4sy_KzgiAazgHaJinzO5gWJDWO9vuvLODzYISRuN2DPN1gHm0ADeGqgNdQCrjfn3KHVf4KZej2llKzCLeN6o6bfvEw4iqOHsaMZTWJ2JtLnYWK9ZCx-GIOTH8FhQ2z1N328L0YbHhN1wzbtDj8Gmh6lJQBfRtzVwgwqUsoYJTS3d9cx-hDJjk28xdQIiaCvX_j-Igg24gzNYVGzr3OXuNgNqfEnMhj27DpjuJEy6rcEQb064VonkD6b-P8V6DWyLQe0gIXIVw4k0zmEIFGojmYsIfnDKdAJEtlBr5hp8Vvlojkg4HpuIl7lg"
    },
    {
      "id": "christmas",
      "occasion": "Christmas",
      "heading": "Merry Christmas, My Love",
      "opensOn": "2026-12-25",
      "flower": "poinsettia",
      "hasSong": false,
      "sealed": "v1.zEYGnD4HkY642AnI.H1vHSwTFfT3m5RmYYpHMbYlOgxSN2TIKupOonGAJCBm8pCx4IfcJ4X_Vk0tg3v5D6e0PXRMC_pcovpaMGeBBur8ZUoKXRHuoQ53lakXxTxQ-2qhxdrJJ63rEgTEWQ0EQaoihMC_k5eCFUYzZ8UF1FzhfUetPbxaYfSAiK_mG2ObCHRhTC5kDYQck2mrq0xyt6rfG-sODJZjAngS9fqn2DskuKxUDC9lttbN5rdmVtT2cqImkvS04sc7XH1NUmpfYWGA6r2r0tn3S1eHYI0nkC6avxk6q_S3OFHRyPzQd2OBPaJS4CVFoyL1PgWXfPK75yMoM-36Y9i7w-qoCjeSRIojt0LFVPkgDO38cW3cGmfMMQwVGLAy2uQWu9znd2pzxcHIxOHdTVJSmoIobyHNvGn-gHJhMcgI70rlDZshxPdFg3v_3XDaUz4NNTqVRrGMKO3VUg2KwowAFhs1509kA0MtEYfqhzO55ObmqefP8xjRAzEYEenRlAvXMkjUPC2hf61-3w-nqYrs8ji_Jrz1rhJrOCQfUN0jvLx1pMBHQxluagMU_-QJPpqibXHZnIDo5isybKNHrroSafgd_e_fnSKqlHr-6k7UOs4UtoakB-e4UbgayYs6mi_7Cmj0Wv-JDyOXxnKD9kiCgQaE_G_a5wrU8ht0DSPybDRr4bG2fq-Mx5yXEM1hEovf68f85LfP21KCV4wQNtU6d_sUutrieZgItA3KMSg"
    },
    {
      "id": "birthday",
      "occasion": "Birthday",
      "heading": "Happy birthday, My Love",
      "opensOn": "2027-01-04",
      "flower": "lily",
      "hasSong": true,
      "sealed": "v1.DQr4394_xJY1wdly.Sxt4LclvBPy02gEl7Zg5JKIfj3nQFbCo1gzPfNatw49xaZZAS6CwUWJ7Ksi8myAG2EBXL7z4miAtaV6H4DTOR-qhOsCJd9RGvRl0tVfwrqOhlniAHJGtpp_CITpGvCRCfnUrjQGXrtey4nB2zsVdfi1RHtidiDoER9Kwbt8aGE_bLku_BRh6ZOWWhaARtdMSm9Yf1OeJV2VEO23br1GDzn2J29WoLaFcHNbj47kk47IsvM-mASjksfXeOA6M1jW1y6lTn0aWA-UDQLuLbbPWbazFUkhobmeECxeRcnCKwpvh9aXViPsbYe7Sz1p2NKvYdbVxp5mn9Je8wZPd2tcxsw_UXtTrZZXSLASdI269XRQErtxWu5f-xytZ0nBZahL_UaTcgV2s2I0P3UbZqtBzjfF6sfhycrj9GSw96MMltx_N01BnqSK7wttA6c6y_TFn5nONAPF4HziKO7t-jPJGAqECz9meMJjT_dgkpHoOMSzPdL5EzI0RCoaOvL0RHT8yetTHBdyb4BU60KRXiCjiYXPDyivpJrud1-TIeXud49n0fiNjHhxDcqkuIR_amYf8ggtBQr3D2jmhjRkRzrvnNnRAe-mL8weczB9Q5CPbyqeMY-dpQ7Va_hqeYqso59Rk_wosAoe3s9u-w2aPPx3nY4jWz-Jleuax9YLrj421ywiXBiGv-VK0630C9krmgm8lZpiStbXB-m54g50kQ9lP0Dpa-pvIqS3V8-Sd2U1pvPxUQxyGmxOGZAB2djka0zdaoQX2FpMDg8R-Y36-WjFL75cthbVTlQxhLe_n3QUDRyowfDOiXMUtEnCo0AKrEcEdWaa72J2fyfKLAB9oGZyaQ1BtVbCqud34Y4ENjY5EpODbozrnQH25rhzqmb55mT7eCyNTvF56Ar3MGRj7R5dMn1e9SK_pFti99KYTk3sZzACwMNF8giKklELnz_Nf-H6-bChIEMo1TWPnO1ILW022cASNngVCXAVZlqSkYlC1gyDbr1eUZ1RxXqstGT7rLy3JDNcI2VKK725OMOsBFKQ6NWJFNplqlGSOwQiQ2k2V2NFCNhAx7k77neR7bZm_Mmm26mhxTE9XLifiwNCTL1fxZ45asvE920dBHD3c-JzVh_vcBDr6dB1J2vd_Lb1FiOrK4QW_huLmXHZWy8abkF32P_P086MHORxFCHAyiJwBQ9Np4un5XhDwdWxEil9y2zlD3-tSZW3ttq6VL2J_N-LZjpCt3_QRfwIEO0CC1bpWrY6Qi7SEjg-rVRVcvlSkW3Ax7tqTB_t0LeSHPwlNVkI1gh2_BS0DLx0P98xepOwRcQ-LuCao3Eziegiu1V-MhFDIV7GsW07xAO5nrb5a1jYzgdS22bTiD5UgCjfp2HxI0GAdA0XJBve4RghVT6UEyEuefDNkbx36WGYT3UM0S8AHAr4fDUF6lYHegODR8TKoSNq6Syr_5K_D120cWJyRq0UE-8w4MBgScNnC6FEJfbt3Hr-QHCOWRZ-H02a36cHWwcOwq7fgHyG9G4xDRrqTSMp6XdNLjKnyPB-6pQAf6L9UuntOaUPo_jJ6u82eNlfJZR2W4AtvP5dKG9zuZoHwrj62cgvDXclFGzNiu1a9_rQKE8QWnN9bN2QYHAHd5msRxjeW7p4YcFr9pqweTtOP0b1IhZo1fqUICeoc32Li0pFu-XsZf4VN6IsfLECLTUMScPcuMCXRhHHClCjPI0gtpuxWrkaZL2LIXpLtb1GeUIpANtHPTC0J8bNzxx3_zYwZ3gnkI8dGpza11wNt4mSgSgA6js9SHiAyTqesEerIi_3JlmmzT0c3pkE5oP9-jv4YZdEcJyBDOi7zCQjisA6QANtrYY4miXzA-jxfEofU8ll6FMtlhe_gCuGk2yOmjsXcN6XXp4TPOcFtOFRPfU5C0TDGdX_pW-hvss4iVcxqhSSQV7EupCnK2X3WgfanV3gBClPDvzbpFwNNoxxJGWq_HoNBLsfOv1VQ1M-Z9B8ZED-xdrL-MapSPGQ6BYi617bpidneWrhvMNLclWY-jXUPHbkG51O92CRaynyqtTaPiFdzEQQvdAtM350L5Co7LP_EFv8mv5-Ku7ujCbuuHu7WywkL-F-_weeZWWiiCJPkgPAG4FYO3Y0"
    },
    {
      "id": "monthsary-4",
      "occasion": "4th Monthsary",
      "heading": "Happy 4th monthsary, My Love",
      "opensOn": "2027-01-06",
      "flower": "carnation",
      "hasSong": false,
      "sealed": "v1.TcMyUdi92kDG3R5b.CXdVqD9hc9y3OHPNQG55T_JT9I91YnQHlXrqj7L4P1sJa4krnl_9TEZOAxgYRFD9dQsfL9q9fkq0_CvahP6Kc258UY-zIVboakhNImZ32fGVsMf_e5boUVN-xEUttTyIYYpi0cUlkpvoEJ7gA-GymSgt-fcy4oNKF_gxO5gu_sPtnHoLjMS_sXGA86uUEe5ucrHQfuYpE40jguRr6IsdLn-WZPE7ftOjlHyv6lrQoHmXxke-NINN7J7usRvq4AqA_WUeLoIq_xd8-YOfAfLggbaNYMJXq1IP06xUq4bFWY2o3keXvKpxr6siiGhW-OJ3zjBoIPZtXa9WnMEO6MbsMChg62S_RHth95z-5BUPvEQxX3teih1KNUjtQfpo7hRBR8yfXHDT_qGrjKLdyvcjUZaqhnP4DzGH9d6M1-JzTD8PHxo--Ux9M8OeoKDSWTyoVOug6qn1TJQPruIrWHL_nRb6dzwweYbDlzJIwEtiI01irqEwH8FQ7i2WmcsgHeyMq4tl4_0kbB5MPeMQmpbHaj3amj1ROIgA2wC1zLtE3otwk345CG8Jf2LapMWWSR8uK_6bCeE1jo8ABzJA38mrLjwaJcRAsGhpB9me7kqu3N4d1C65BEgH1COsKUs4QfDntDbvc6HEmmhWcUUvff7FqnuFIejTE2LNLQVeXWyDzvV0vKwyx_SKKtJylVUbVG7Ci1i63YXy4LSdWK6e843SIngh1qGdOmIbkPMjoXDQz4UENWCvM9BNnhlV2pblxY3d_tdoejKVJrlpRUC6Itsyr8IEBWyipKa0iuRrP2MT7HnG2NOgLoL5ES5cNwFD7seiBZh0KQ"
    },
    {
      "id": "valentines",
      "occasion": "Valentine's Day",
      "heading": "Happy Valentine's Day, My Love",
      "opensOn": "2027-02-14",
      "flower": "peony",
      "hasSong": false,
      "sealed": "v1.ozqeQ7DsILN0Dm8F.Lc-82tr3UizFWwK_l0fluNe78hnUF97oi5bULqkyrSqAMGfbUqmdqeth63kuhDxGE04xQNS8DaqvFQTUysizisbVyYF3Uxo9urlHETwfCVSdxpjtgg6c7WPH2AcFlkp08L0S1kIhXeAolWorAsEpZ67O6WJqmxZgf-IFQmYftEXWdrC7FcMoEVR2VOfmgNzscTF8R20L_Qwu8U7LdxCx1iJ5XculolmW24t46hdBfCKzCvxZj2ZR43uiFebOMZmxEzzetRyL7OY4lx9kh4DfYW6xyB-MHWcs6z6glKuVnIaaJCIDVsiZ0PjZ4U_A4FCO96e3AR3ehuRKgAz9LxbvEsUQALqh_xYRKh5oNqEgHXnsx8dIvM15Sc8Qgy6zCmOzhkQL5EX-zyMEcv3-h9BubjZnX4ZtlcE_x-MQD-GTGHcM-G282XEP8HZ3G0FBGDILxYrZwx7zV3GuhmBcUZDJjK17SeLUGmVSD1k31MfwB29iVYi0N068qjtGqqncNH8HwPkVyOHa_xB_MiRePvuwYKptdfEHg7dbyv08VZnwDqGlFzo763EO0r70Twj7H0mzgcJgFKbkawALrYfJadmMsYl8OMORL12KQ9GzTf-t9FMWOO9kN2oQjWEpq4QlxO8bciwSSU-9U3ywp7UIkXvI5Iw9kjcVNzm834xNcH2BWQhYO1LFvD5wJGZRKlE4SNuYVRwR8bg4QjptScqkrzSi4R1sBJKqJSGGVLXS_L4uwSibOjTQTI8oGcAAp8tYkH-W4qOp2M48AqvkEozjwKFbr5uQb4eQCb8p7EXyS3PSnWqt8EmqjlmHvZUG"
    }
  ]
};
