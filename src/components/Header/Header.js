import React, { useEffect, useState } from 'react';
import { Dropdown, Badge } from 'react-bootstrap';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { ToastContainer, toast } from 'react-toastify';
import { useContext } from 'react';
import { MyContext1 } from '../../Context/MyContext';
import logo from '../../../src/Assests/favicon.png';
import SideBar from '../Sidebar/SideBar';
import defaultAvatar from '../../images/profilemenu-65caeb5829a14.png';
import { useLocation } from "react-router-dom";
const Header = () => {
  const navigate = useNavigate();
  const [anchorEl, setAnchorEl] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [count, setCount] = useState(0);
  const [userData, setUserData] = useState({});
  const [image, setImage] = useState([])
  const { text, setText } = useContext(MyContext1)
  const userId = JSON.parse(localStorage.getItem("data123"))?.id;
  useEffect(() => {
    if (userId) {
      fetchNotifications();
      fetchProfileData();
      markNotificationsAsSeen();
    }
  }, [userId]);
  const fetchNotifications = async () => {
    try {
      const response = await axios.post(`${process.env.REACT_APP_BASE_URL}notification-users`, { user_id: userId });
      setNotifications(response.data.data || []);
      setCount(response.data.unseenCount || 0);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to fetch notifications');
    }
  };
  const fetchProfileData = async () => {
    try {
      const response = await axios.post(`${process.env.REACT_APP_BASE_URL}GetSupplierProfile`, { supplier_id: userId });
      setImage(response.data.data.profile)
      setUserData(response.data.data || {});
    } catch (error) {
      toast.error("Failed to fetch profile data");
    }
  };
  const markNotificationsAsSeen = async () => {
    try {
      await axios.post(`${process.env.REACT_APP_BASE_URL}notification-status`, { user_id: userId });
    } catch (error) {
      console.error("Failed to mark notifications as seen");
    }
  };
  const handleNotificationClick = () => {
    navigate('/supplier/notifications');
  };
  const handleLogout = () => {
    localStorage.clear();
    navigate('/');
  };

  // pp
  const [openMob, setOpenMob] = useState(false);
  const location = useLocation();
  useEffect(() => {

    if (window.innerWidth <= 767) {
      setOpenMob(false);
    }

  }, [location.pathname]);
  useEffect(() => {

    const handleScroll = () => {
      if (window.innerWidth <= 767) {
        setOpenMob(false);
      }
    };

    window.addEventListener("scroll", handleScroll);

    return () => window.removeEventListener("scroll", handleScroll);

  }, []);

  return (
    <>
      <header className='header' style={{ backgroundColor: "#f0f2f5" }}>
        <div className="container-fluid">
          <div className='d-flex justify-content-between align-items-center justify-content-md-end'>
            <div className='d-block d-md-none'>
              <img src={logo} alt="Logo" height={40} />
            </div>
            <div>
              <div className='d-flex justify-content-end align-items-center gap-2 gap-sm-4'>
                <div className=''>
                  <Dropdown>
                    <Dropdown.Toggle variant="" id="dropdown-basic">
                      <NotificationsActiveIcon className='fs-3' />
                      {count > 0 && <Badge bg="danger">{count}</Badge>}
                    </Dropdown.Toggle>
                    <Dropdown.Menu className='sidebar123 pt-0'>
                      <p className=' ps-3 notiHead mb-0 py-2'>Notifications</p>
                      <div className='notificationScroll'>
                        {notifications.length > 0 ? (
                          notifications.map((notification, index) => (
                            <div className='bg-light border-bottom notificationAsiaBack' onClick={handleNotificationClick} key={index}>
                              <Dropdown.Item>
                                <h6 className='mt-2'>{notification.title}</h6>
                                <p className='description'><small>{notification.description}</small></p>
                              </Dropdown.Item>
                            </div>
                          ))
                        ) : (
                          <p className='text-center'>No new notifications</p>
                        )}
                      </div>
                    </Dropdown.Menu>
                  </Dropdown>
                </div>
                <div style={{ width: '35px', height: '35px' }} className='me-0 me-md-5'>
                  <img
                    src={
                      text && text !== "null" && text !== "undefined"
                        ? `${process.env.REACT_APP_BASE_URL_image}${text}`
                        : (image && image !== "null" && image !== "undefined"
                            ? `${process.env.REACT_APP_BASE_URL_image}${image}`
                            : defaultAvatar)
                    }
                    alt="img"
                    id="basic-button"
                    aria-controls={anchorEl ? 'basic-menu' : undefined}
                    aria-haspopup="true"
                    aria-expanded={anchorEl ? 'true' : undefined}
                    onClick={(e) => setAnchorEl(e.currentTarget)}
                    style={{ cursor: 'pointer', width: '100%', height: '100%', borderRadius: '50%' }}
                  />
                </div>
                <Menu
                  id="basic-menu"
                  anchorEl={anchorEl}
                  open={Boolean(anchorEl)}
                  onClose={() => setAnchorEl(null)}
                  MenuListProps={{ 'aria-labelledby': 'basic-button' }}
                >
                  <MenuItem onClick={() => { navigate('/supplier/profile'); setAnchorEl(null); }}>Profile</MenuItem>
                  <MenuItem onClick={() => { navigate('/supplier/changepassword'); setAnchorEl(null); }}>Change Password</MenuItem>
                  <MenuItem onClick={() => { navigate('/supplier/user'); setAnchorEl(null); }}>Messages</MenuItem>
                  <MenuItem onClick={() => { navigate('/supplier/ProfileSection'); setAnchorEl(null); }}>Profile Section</MenuItem>
                  <MenuItem onClick={() => { handleLogout(); setAnchorEl(null); }}>Logout</MenuItem>
                </Menu>
                <button className='d-none barBtn' onClick={() => setOpenMob(true)}><i class="fa fa-bars" aria-hidden="true"></i></button>
              </div>
            </div>
          </div>
        </div>
        <ToastContainer />
      </header>
      <div on className={`mobileSideBarHead ${openMob ? "show" : ""}`}>
        <i className={`fa fa-times closeSideMob ${openMob ? "d-block" : "d-none"}`}
          aria-hidden="true" onClick={() => setOpenMob(false)}></i>
        <SideBar closeMobileSidebar={() => setOpenMob(false)} />
      </div>
    </>
  );
};
export default Header;
